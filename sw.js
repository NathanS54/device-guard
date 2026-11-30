// Device Guard's service worker. Its only job is notifications: it shows the
// push the server sends when the laptop raises an alert, even while the phone
// app is closed, and opens the app when the notification is tapped. It caches
// nothing, so the site always loads fresh.

// A newly published worker takes over at once instead of waiting until every
// copy of the app is closed, so a fix to notifications reaches phones quickly.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let alert = {};
  try {
    alert = event.data ? event.data.json() : {};
  } catch {
    // An unreadable message still shows the notification (iPhone requires one).
  }
  const when =
    typeof alert.alertedAt === "string"
      ? new Date(alert.alertedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : null;
  event.waitUntil(
    self.registration.showNotification(alert.title || "ALERT: someone has taken or moved your laptop", {
      body: when === null ? "Tap to see the video." : `At ${when}. Tap to see the video.`,
      tag: alert.alertId || "device-guard-alert",
      icon: "icon-192.png",
      data: { alertId: typeof alert.alertId === "string" ? alert.alertId : null },
    }),
  );
});

// Tapping the notification opens that alert: an app that is already open is
// brought to the front and told which alert; otherwise the app opens with the
// alert in its address (?alert=…), and plays it once its list loads.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const alertId = event.notification.data?.alertId ?? null;
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (open.length > 0) {
        const app = await open[0].focus();
        if (alertId !== null) {
          app.postMessage({ type: "open-alert", alertId });
        }
        return app;
      }
      const address = new URL("./?view=phone", self.registration.scope);
      if (alertId !== null) {
        address.searchParams.set("alert", alertId);
      }
      return self.clients.openWindow(address.href);
    })(),
  );
});
