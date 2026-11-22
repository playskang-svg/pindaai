// SajuPindaAI 앱 설치(PWA)용 서비스 워커: 항상 네트워크 우선, 오프라인일 때만 저장해 둔 첫 화면을 보여줌
const CACHE = 'pindaai-v1';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['/', '/icons/icon-192.png'])));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;   // API·이미지 등은 브라우저 기본 동작
  e.respondWith(fetch(e.request).catch(() => caches.match('/')));
});
