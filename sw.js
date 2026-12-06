// Офлайн режим: всичко нужно се пази в телефона след първото отваряне.
// При всяка промяна на файловете смени VERSION, за да се появи новата версия на телефона.
const VERSION = 'nnp-1.2.0';
const FONTS = 'nnp-fonts';
const DEV = ['localhost', '127.0.0.1'].includes(self.location.hostname);
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/ui.js',
  'js/store.js',
  'js/dates.js',
  'js/visits.js',
  'js/astro.js',
  'js/proto.js',
  'js/folk.js',
  'js/lunar-days.js',
  'js/tarot.js',
  'js/holidays.js',
  'js/fasting.js',
  'js/kitchen-model.js',
  'js/icons.js',
  'js/photos.js',
  'js/config.js',
  'js/cycle-model.js',
  'js/views/calendar.js',
  'js/views/cycle.js',
  'js/views/goals.js',
  'js/views/corner.js',
  'js/views/settings.js',
  'js/views/dreams.js',
  'js/views/fasts.js',
  'js/views/sky.js',
  'js/views/cards.js',
  'js/views/kitchen.js',
  'js/views/recipe.js',
  'img/hero.webp',
  'img/q1-winter.webp',
  'img/q2-spring.webp',
  'img/q3-summer.webp',
  'img/q4-autumn.webp',
  'img/cycle.webp',
  'img/books.webp',
  'img/travel.webp',
  'img/gifts.webp',
  'img/dreams.svg',
  'img/kitchen.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
];

// 78-те карти Таро — свалят се веднъж и стоят в отделна памет, която не се трие при нова версия.
// Ако картинките на картите някога се сменят, смени и името на тази памет.
const TAROT_CACHE = 'nnp-tarot-1';
const SUITS = ['wands', 'cups', 'swords', 'pents'];
const TAROT = [
  ...Array.from({ length: 22 }, (_, i) => `img/tarot/maj${String(i).padStart(2, '0')}.webp`),
  ...SUITS.flatMap((s) => Array.from({ length: 14 }, (_, i) => `img/tarot/${s}${String(i + 1).padStart(2, '0')}.webp`)),
];

self.addEventListener('install', (e) => {
  // cache: 'reload' — винаги от сървъра, а не стар файл от паметта на браузъра
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => caches.open(TAROT_CACHE))
      .then((t) =>
        // Сваля се само липсващата карта. Ако я има от стара версия, се взима оттам.
        // Картите не спират инсталирането, ако нещо се обърка — ще се свалят при нужда.
        Promise.all(
          TAROT.map(async (u) => {
            try {
              if (await t.match(u)) return;
              const old = await caches.match(u, { ignoreSearch: true });
              if (old) return await t.put(u, old);
              await t.add(new Request(u, { cache: 'reload' }));
            } catch (err) {}
          })
        )
      )
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== FONTS && k !== TAROT_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // при разработка на компютъра — винаги най-новите файлове
    if (DEV) {
      e.respondWith(fetch(req.url, { cache: 'no-cache' }).catch(() => caches.match(req, { ignoreSearch: true })));
      return;
    }
    if (req.mode === 'navigate') {
      e.respondWith(caches.match('index.html').then((r) => r || fetch(req)));
      return;
    }
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONTS).then(async (c) => {
        const hit = await c.match(req);
        const net = fetch(req)
          .then((res) => {
            if (res.ok || res.type === 'opaque') c.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || net;
      })
    );
  }
});
