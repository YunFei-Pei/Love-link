/* Love-Link · service worker
   Handles system notifications so they also work while the page is in the
   background. A pure static page cannot wake itself after the browser is
   fully closed; that would require a push service. */
'use strict';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const scope = self.registration.scope;
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of list) {
      if (client.url.indexOf(scope) === 0) {
        await client.focus();
        client.postMessage({ type: 'll-open-chat' });
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(scope + 'index.html');
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'notify') {
    event.waitUntil(self.registration.showNotification(data.title || 'Love-Link', data.options || {}));
  }
});
