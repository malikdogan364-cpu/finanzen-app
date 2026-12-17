/* Service Worker: legt die App (nur Code, keine Daten) im Zwischenspeicher ab, damit sie offline startet.
   App-Dateien: zuerst aus dem Netz (immer die neueste Version), ohne Netz aus dem Speicher.
   Texterkennung (ocr/): aus dem Speicher (groß, ändert sich nie). */
const VERSION = 'finanzen-v24';       // bei jeder Änderung an der App hochzählen
const DATEIEN = ['./', 'index.html', 'style.css', 'app.js', 'erfassen.js', 'werkzeuge.js', 'details.js', 'cockpit.js', 'neu.js', 'bedienung.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'logos/sparkasse.png', 'logos/n26.png', 'logos/norisbank.png', 'logos/easybank.png', 'logos/paypal.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN.map(d => new Request(d, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(namen => Promise.all(namen.filter(n => n !== VERSION).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

function mitZeitlimit(p, ms) { return Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Error('zeit')), ms))]); }

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (/\/ocr\//.test(e.request.url)) {
    e.respondWith(caches.match(e.request).then(t => t || fetch(e.request).then(r => {
      if (r.ok) { const k = r.clone(); caches.open(VERSION).then(c => c.put(e.request, k)); }
      return r;
    })));
    return;
  }
  e.respondWith(
    mitZeitlimit(fetch(e.request, {cache: 'no-cache'}), 4000).then(r => {
      if (r.ok) { const k = r.clone(); caches.open(VERSION).then(c => c.put(e.request, k)); }
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(t => t || caches.match('index.html')))
  );
});

// Benachrichtigungen vom PC (Web Push): anzeigen und beim Antippen die App öffnen
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = {text: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.titel || 'Finanzen', {
    body: d.text || '', tag: d.tag || undefined, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: {ziel: d.ziel || ''}}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const ziel = './' + (e.notification.data && e.notification.data.ziel ? '#ziel=' + e.notification.data.ziel : '');
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(l => {
    for (const c of l) { if ('focus' in c) { c.postMessage({ziel: e.notification.data && e.notification.data.ziel}); return c.focus(); } }
    return self.clients.openWindow(ziel);
  }));
});