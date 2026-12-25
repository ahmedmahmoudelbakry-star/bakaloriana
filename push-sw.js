// Service worker for بكالوريانا web notifications.
// Handles a push payload (title/body/url) and opens the app on tap.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) { event.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (event) {
  var data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    try { data = { body: event.data ? event.data.text() : '' }; } catch (e2) { data = {}; }
  }
  var title = data.title || 'بكالوريانا';
  var body = data.body || 'يلا نذاكر شوية النهاردة';
  event.waitUntil(self.registration.showNotification(title, {
    body: body,
    icon: 'icons/Icon-192.png',
    badge: 'icons/Icon-192.png',
    tag: data.tag || 'bakaloriana',
    dir: 'rtl',
    lang: 'ar',
    data: { url: data.url || './' }
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if ('focus' in c) {
        if (c.navigate && c.url !== url) { try { c.navigate(url); } catch (e) {} }
        return c.focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});
