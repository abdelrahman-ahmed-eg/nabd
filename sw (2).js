/* عامل الخدمة: التطبيق يفتح ويشتغل بدون اتصال */
const V = 'alexhosp-v1';
// كل ملف لوحده: لو ملف مش موجود في نسخة الملف الواحد، الباقي يتخزّن عادي
const SHELL = ['./', './index.html', './manifest.webmanifest', './brand/icon.svg',
               './styles.css', './app.js', './data/hospitals.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) =>
    Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)))
  ).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // بلاطات الخريطة: من الكاش فورًا، وتحديث في الخلفية
  if (url.hostname.endsWith('tile.openstreetmap.org')) {
    e.respondWith(caches.open(V + '-tiles').then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
      return hit || (await net) || new Response('', { status: 504 });
    }));
    return;
  }

  // التنقل: الكاش أولًا (يفتح بدون شبكة)، ثم الشبكة
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then((hit) => hit || fetch(req).catch(() => caches.match('./'))));
    return;
  }

  // بقية الملفات: من الكاش فورًا مع تحديث في الخلفية
  e.respondWith(caches.open(V).then(async (c) => {
    const hit = await c.match(req);
    const net = fetch(req).then((r) => { if (r.ok && url.origin === location.origin) c.put(req, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || new Response('', { status: 504 });
  }));
});
