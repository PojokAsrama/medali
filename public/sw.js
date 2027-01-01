/*
 * Shows the notifications of MEDALI on a phone, also while the app is
 * closed. It keeps no page and no record: without internet MEDALI does
 * not open.
 */

const OPENING = /^\/buka\/[a-z-]+$/;

/** What was sent, or a plain line: a phone must always show something. */
function messageOf(event) {
  try {
    const { title, body, path } = event.data.json();
    return { title, body, path };
  } catch {
    return { title: "MEDALI", body: "Ada kabar baru di MEDALI.", path: "/" };
  }
}

self.addEventListener("push", (event) => {
  const { title, body, path } = messageOf(event);
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/medali-192.png",
      lang: "id",
      // One that comes twice takes the place of the first.
      tag: title,
      renotify: true,
      data: { path },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.path;
  event.waitUntil(self.clients.openWindow(OPENING.test(path) ? path : "/"));
});
