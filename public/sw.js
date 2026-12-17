'use strict';
// توصيلة — service worker للإشعارات (Web Push).
// بيستقبل الإشعار من السيرفر ويعرضه حتى لو التطبيق مقفول أو في تاب تاني.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'توصيلة', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'توصيلة';
  const body = data.body || '';
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, {
        body,
        dir: 'rtl',
        lang: 'ar',
        tag: data.tag || 'tawseela',
        renotify: true,
        data: { url: data.url || '/' },
      });
      // لو التطبيق مفتوح، نبلّغه فورًا يحدّث قايمة الإشعارات والجرس
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of list) c.postMessage({ type: 'tawseela-push', title, body });
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
