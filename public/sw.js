// public/sw.js — 수호 서비스 워커 (PWA + 푸시 알림)
const CACHE_NAME = 'suho-v1';
const STATIC_ASSETS = ['/', '/index.html', '/style.css', '/app.js'];

// ── 설치: 정적 파일 캐시 ──────────────────────────────────────────────────────
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// ── 활성화: 이전 캐시 삭제 ───────────────────────────────────────────────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ── 네트워크 요청: Cache First (정적) / Network First (API) ──────────────────
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // API 요청은 항상 네트워크 우선
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(
      fetch(e.request).catch(() => caches.match(e.request))
    );
    return;
  }

  // 정적 파일은 캐시 우선
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});

// ── 푸시 알림 수신 ────────────────────────────────────────────────────────────
self.addEventListener('push', e => {
  const data = e.data?.json() || {};
  const title   = data.title   || '수호 (水護)';
  const options = {
    body:    data.body    || '날씨 정보를 확인하세요.',
    icon:    '/icons/icon-192.png',
    badge:   '/icons/icon-192.png',
    vibrate: [200, 100, 200],
    data:    { url: data.url || '/' },
    actions: [
      { action: 'open',    title: '앱 열기' },
      { action: 'dismiss', title: '닫기'   },
    ],
  };
  e.waitUntil(self.registration.showNotification(title, options));
});

// ── 알림 클릭 ────────────────────────────────────────────────────────────────
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'dismiss') return;
  e.waitUntil(clients.openWindow(e.notification.data?.url || '/'));
});
