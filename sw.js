// Offline support. Each version saves its own full copy of the app. A new version waits
// until the person taps Refresh (or every copy of the app is closed), then takes over.
const VERSION = '1.2'; // set by build-app.ps1
const CACHE = 'pump-trainer-' + VERSION;
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;500;600;700&display=swap';

// Fonts are optional: the app falls back to the phone's own font without them.
async function saveFonts(cache) {
  try {
    const res = await fetch(FONT_CSS);
    if (!res.ok) return;
    await cache.put(FONT_CSS, res.clone());
    const urls = [...(await res.text()).matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]);
    await Promise.allSettled(urls.map(u => cache.add(u)));
  } catch (e) {}
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async f => {
      const res = await fetch(f + '?v=' + VERSION, { cache: 'reload' });
      if (!res.ok) throw new Error(f + ' ' + res.status);
      await cache.put(f, res);
    }));
    await saveFonts(cache);
  })());
});

self.addEventListener('message', e => { if (e.data === 'refresh') self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('pump-trainer-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (req.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(req.mode === 'navigate' ? './index.html' : req);
    return saved || fetch(req);
  })());
});
