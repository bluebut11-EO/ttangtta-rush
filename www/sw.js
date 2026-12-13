// Ttangtta Rush (땅따 러시) 오프라인 캐시. 게임 파일을 바꾸면 VERSION 숫자를 올려 주세요.
const VERSION = 'ttangtta-v9';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './js/rules.js',
  './js/i18n.js',
  './js/content.js',
  './js/bgm.js',
  './js/audio.js',
  './js/intro.js', './js/game.js', './js/endcard.js',
  './art/end/win.webp', './art/end/lose.webp',
  './fonts/jua-game.woff2',
  './fonts/gowun-game.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './art/cast/bori.webp',
  './art/cast/jiu.webp',
  './art/cast/kkaebi.webp',
  './art/cast/me.webp',
  './art/cast/mukseon.webp',
  './art/cast/somi.webp',
  './art/cast/tangja.webp',
  './art/region/desert.webp',
  './art/region/field.webp',
  './art/region/ice.webp',
  './art/region/sky.webp',
  './art/region/volcano.webp'
];
// 오케스트라 음악: 하나라도 못 받아도 설치는 계속 (게임은 코드 음악으로 대신 연주)
const OPTIONAL = ['title', 'map', 'story', 'field', 'field_hurry', 'desert', 'desert_hurry',
  'ice', 'ice_hurry', 'volcano', 'volcano_hurry', 'sky', 'sky_hurry', 'end_win', 'end_lose'].map(n => './media/music/' + n + '.mp3');

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION)
    .then(cache => cache.addAll(FILES).then(() => Promise.all(OPTIONAL.map(f => cache.add(f).catch(() => {})))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 같은 사이트 파일은 캐시 우선, 글꼴 같은 외부 파일은 네트워크 우선(실패 시 캐시)
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  if (sameOrigin) {
    event.respondWith(caches.match(req).then(hit => hit || fetch(req)));
  } else {
    event.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })
        .catch(() => caches.match(req))
    );
  }
});
