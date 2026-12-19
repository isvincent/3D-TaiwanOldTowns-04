// Service Worker：App 殼層預先快取；縮圖逐次快取；影片走網路（避免大量佔用空間與 Range 請求問題）
const VERSION = 'tw3d-v3';
const SHELL = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest', 'data/places.json',
  'js/main.js', 'js/island.js', 'js/town.js', 'js/models.js', 'js/audio.js',
  'vendor/three/three.module.js', 'vendor/three/three.core.js', 'vendor/three/addons/OrbitControls.js', 'vendor/three/addons/CSS2DRenderer.js',
  'vendor/gsap.min.js', 'vendor/tone.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('.mp4')) return; // 影片直接走網路
  if (req.mode === 'navigate') { e.respondWith(fetch(req).catch(() => caches.match('index.html'))); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {
    const net = fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});
