/* وضعیت مرحله F: نصب پوستهٔ آفلاین و به‌روزرسانی manifest، دارایی‌ها را دسته‌های کوچک کش می‌کند تا نصب Service Worker با تعداد بالای chunkها متوقف نشود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
const CACHE_NAME = 'arya-shell-v8d7ba3c6d3c398ea';
const API_CACHE = 'arya-api-v11';
const DB_NAME = 'arya-offline-queue';
const DB_VERSION = 2;
let activeToken = '';
let activeUserId = '';

function userIdFromToken(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return String(payload.nameid || payload.sub || payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] || '');
  } catch { return ''; }
}

const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icons/arya-192.svg",
  "/icons/arya-512.svg",
  "/chart-builder.html",
  "/controls-test.html",
  "/desktop-dialog.html",
  "/online-setup.html",
  "/update-manager.html",
  "/fonts/vazirmatn.css",
  "/fonts/sahel.css",
  "/fonts/shabnam.css",
  "/fonts/samim.css",
  "/fonts/gandom.css",
  "/arya/arya-calendar-picker.js?v=64e292cff4f908c0",
  "/arya/arya-textbox.css?v=7a36dd6ec1763953",
  "/arya/arya-textbox.js?v=6c3cb3d7828d3524",
  "/arya/arya-time-picker.js?v=cbabd1f49d95bdd2",
  "/arya/arya.css?v=d3b05797088ba533",
  "/controls/adornments.css?v=0e551783b36ad5c0",
  "/css/arya-app-overrides.css?v=67341cfa67944e60",
  "/css/arya-app.css?v=6c626ef18f89408b",
  "/css/arya-chart-builder.css?v=6e6daad656fb576b",
  "/css/arya-desktop-dialog.css?v=974f66409bdb020c",
  "/css/arya-online-setup.css?v=62a0fe838c970d3d",
  "/css/arya-update-manager.css?v=050e39676171c530",
  "/js/arya-api-runtime.js?v=624530a1a804becf",
  "/js/arya-app-core.js?v=77c6e187d313ed03",
  "/js/arya-auth-settings.js?v=b5b9e3aefb537113",
  "/js/arya-chart-builder.js?v=e032ca65a0c0cd68",
  "/js/arya-chart-engine.js?v=d8d8017a95857c3b",
  "/js/arya-desktop-dialog.js?v=e878e0cbb9745cd7",
  "/js/arya-list-manager.js?v=b5cd1d0da413c2bb",
  "/js/arya-load-planning.js?v=e15b4f4d5d401ce6",
  "/js/arya-module-loader.js?v=07f7f21861975fcf",
  "/js/arya-online-setup.js?v=f9eaa0947906ed4e",
  "/js/arya-operations.js?v=44bbcb2f71ba4dec",
  "/js/arya-pwa-registration.js?v=ecda1c93419e34cd",
  "/js/arya-reference-reports-import.js?v=1d6f6c7f367372c6",
  "/js/arya-report-chart-bridge.js?v=053ac51d22087275",
  "/js/arya-update-manager.js?v=829bb3d84ba9c5dd",
  "/js/arya-users-dashboard.js?v=9d0d22cf44c7963a",
  "/vendor/kashi/kashi-font.css?v=b5f619e8b2c08878",
  "/vendor/kashi/fonts/Main/Kashi/Webfonts/Kashi-Variable.woff2?v=c3f83ca89d188047",
  "/vendor/kashi/fonts/FaNum/KashiFaNum/Webfonts/KashiFaNum-Variable.woff2?v=185913ffbf023a96",
  "/vendor/kashi/fonts/NoEn/KashiNoEn/Webfonts/KashiNoEn-Variable.woff2?v=529c814256566338",
  "/modules/manifest.json?v=0bf0a09b1b03e496"
];

async function cacheAssetsInBatches(cache, assets, batchSize = 12) {
  for (let offset = 0; offset < assets.length; offset += batchSize) {
    await cache.addAll(assets.slice(offset, offset + batchSize));
  }
}

async function cacheOptionalAssetsInBatches(cache, assets, batchSize = 12) {
  for (let offset = 0; offset < assets.length; offset += batchSize) {
    await Promise.allSettled(assets.slice(offset, offset + batchSize).map(asset => cache.add(asset)));
  }
}

async function cacheApplicationShell() {
  const cache = await caches.open(CACHE_NAME);
  await cacheAssetsInBatches(cache, APP_SHELL);
  const moduleResponse = await fetch('/modules/manifest.json', { cache: 'no-store' });
  if (!moduleResponse.ok) throw new Error('Shared module manifest could not be loaded.');
  const moduleManifest = await moduleResponse.json();
  const moduleAssets = Array.isArray(moduleManifest.precache) ? moduleManifest.precache : [];
  if (moduleAssets.length === 0) throw new Error('Shared module manifest has no offline assets.');
  await cacheAssetsInBatches(cache, moduleAssets);
  try {
    const response = await fetch('/fonts/manifest.json', { cache: 'no-store' });
    if (response.ok) {
      const assets = await response.json();
      await cacheOptionalAssetsInBatches(cache, Array.isArray(assets) ? assets : []);
    }
  } catch {}
}

self.addEventListener('install', event => {
  event.waitUntil(cacheApplicationShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => ![CACHE_NAME, API_CACHE].includes(key)).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

function openQueueDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('queue')) {
        const store = db.createObjectStore('queue', { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('failed')) {
        const store = db.createObjectStore('failed', { keyPath: 'id' });
        store.createIndex('failedAt', 'failedAt');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function queuePut(item) {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('queue', 'readwrite');
    tx.objectStore('queue').put(item);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function queueAll() {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('queue', 'readonly');
    const request = tx.objectStore('queue').getAll();
    request.onsuccess = () => { db.close(); resolve(request.result || []); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

async function queueUpdate(item) {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('queue', 'readwrite');
    tx.objectStore('queue').put(item);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function failedAll() {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('failed', 'readonly');
    const request = tx.objectStore('failed').getAll();
    request.onsuccess = () => { db.close(); resolve(request.result || []); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

async function moveToFailed(item, status, responseText) {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['queue', 'failed'], 'readwrite');
    tx.objectStore('failed').put({
      ...item,
      failedAt: Date.now(),
      lastStatus: status,
      lastError: String(responseText || '').slice(0, 2000)
    });
    tx.objectStore('queue').delete(item.id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function retryFailedQueue() {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['queue', 'failed'], 'readwrite');
    const queue = tx.objectStore('queue');
    const failed = tx.objectStore('failed');
    const request = failed.getAll();
    let moved = 0;
    request.onsuccess = () => {
      for (const item of request.result || []) {
        const { failedAt, lastStatus, lastError, ...queued } = item;
        queue.put({ ...queued, createdAt: Date.now(), attempts: 0 });
        failed.delete(item.id);
        moved++;
      }
    };
    tx.oncomplete = () => { db.close(); resolve(moved); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function queueDelete(id) {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('queue', 'readwrite');
    tx.objectStore('queue').delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

async function notifyClients(message) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) client.postMessage(message);
}

async function userCacheKey(request) {
  const url = new URL(request.url);
  const authorization = request.headers.get('Authorization') || '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(authorization));
  const fingerprint = [...new Uint8Array(digest)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  url.searchParams.set('__arya_user', fingerprint);
  return new Request(url.toString(), { method: 'GET' });
}

async function handleApiRead(request) {
  const key = await userCacheKey(request);
  try {
    const response = await fetch(request.clone());
    if (response.ok) {
      const cache = await caches.open(API_CACHE);
      await cache.put(key, response.clone());
      return response;
    }
    if (![502, 503, 504].includes(response.status)) return response;
    const cached = await caches.match(key);
    return cached || response;
  } catch {
    const cached = await caches.match(key);
    if (cached) return cached;
    return new Response(JSON.stringify({ message: 'این اطلاعات هنوز روی این دستگاه ذخیره نشده است. پس از اتصال، یک‌بار صفحه را بازخوانی کنید.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
}

async function handleApiWrite(request) {
  try {
    const response = await fetch(request.clone());
    if (![502, 503, 504].includes(response.status)) return response;
  } catch {}
  {
    const url = new URL(request.url);
    const contentType = request.headers.get('Content-Type') || '';
    const excluded = url.pathname.includes('/auth/login')
      || url.pathname.includes('/auth/change-password')
      || url.pathname.includes('/admin/')
      || url.pathname.includes('/import/')
      || contentType.includes('multipart/form-data');
    if (excluded) {
      return new Response(JSON.stringify({ message: 'این عملیات در حالت آفلاین قابل انجام نیست.' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      });
    }

    const id = crypto.randomUUID();
    const body = await request.clone().arrayBuffer();
    const headers = {};
    for (const [name, value] of request.headers.entries()) {
      if (!['content-length', 'authorization'].includes(name.toLowerCase())) headers[name] = value;
    }
    const ownerId = userIdFromToken((request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
    if (!ownerId) {
      return new Response(JSON.stringify({ message: 'نشست کاربری معتبر نیست؛ دوباره وارد شوید.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      });
    }
    await queuePut({ id, url: request.url, method: request.method, headers, body, userId: ownerId, createdAt: Date.now(), attempts: 0 });
    try { await self.registration.sync.register('arya-offline-sync'); } catch {}
    await notifyClients({ type: 'OFFLINE_QUEUED', id });
    return new Response(JSON.stringify({
      queued: true,
      queueId: id,
      message: 'عملیات در دستگاه ذخیره شد و پس از اتصال دوباره ارسال می‌شود.'
    }), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
}

async function flushQueue() {
  const items = (await queueAll()).sort((a, b) => a.createdAt - b.createdAt);
  let completed = 0;
  let rejected = 0;
  let deferred = 0;
  for (const item of items) {
    if (!activeToken || !activeUserId || item.userId !== activeUserId) break;
    const headers = new Headers(item.headers || {});
    headers.set('Authorization', 'Bearer ' + activeToken);
    try {
      const response = await fetch(item.url, {
        method: item.method,
        headers,
        body: item.method === 'DELETE' ? undefined : item.body
      });
      if (response.ok) {
        await queueDelete(item.id);
        completed++;
        continue;
      }
      if (response.status === 401) {
        deferred++;
        break;
      }
      if (response.status === 408 || response.status === 429 || response.status >= 500) {
        await queueUpdate({ ...item, attempts: (item.attempts || 0) + 1, lastAttemptAt: Date.now() });
        deferred++;
        break;
      }
      const responseText = await response.clone().text().catch(() => '');
      await moveToFailed(item, response.status, responseText);
      rejected++;
      await notifyClients({
        type: 'OFFLINE_SYNC_REJECTED',
        id: item.id,
        status: response.status,
        message: 'عملیات در سرور پذیرفته نشد؛ برای جلوگیری از حذف اطلاعات در فهرست خطاها نگهداری شد.'
      });
    } catch {
      await queueUpdate({ ...item, attempts: (item.attempts || 0) + 1, lastAttemptAt: Date.now() });
      deferred++;
      break;
    }
  }
  await notifyClients({
    type: 'OFFLINE_SYNC_FINISHED',
    completed,
    rejected,
    deferred,
    remaining: (await queueAll()).length,
    failed: (await failedAll()).length
  });
}

self.addEventListener('sync', event => {
  if (event.tag === 'arya-offline-sync') event.waitUntil(flushQueue());
});

self.addEventListener('message', event => {
  const data = event.data || {};
  if (data.type === 'AUTH_TOKEN') {
    activeToken = data.token || '';
    activeUserId = userIdFromToken(activeToken);
    if (activeToken && activeUserId) event.waitUntil(flushQueue());
  }
  if (data.type === 'FLUSH_QUEUE') event.waitUntil(flushQueue());
  if (data.type === 'RETRY_FAILED_QUEUE') {
    event.waitUntil((async () => {
      const moved = await retryFailedQueue();
      await notifyClients({ type: 'OFFLINE_FAILED_REQUEUED', moved });
      await flushQueue();
    })());
  }
  // وضعیت: نسخه پوسته‌ای را که همین Service Worker کنترل می‌کند به صفحه اعلام می‌کند.
  if (data.type === 'GET_APP_VERSION') {
    const status = { type: 'ARYA_APP_VERSION', shellVersion: CACHE_NAME, shellBuild: CACHE_NAME.replace('arya-shell-v', '') };
    event.ports?.[0]?.postMessage(status);
    event.source?.postMessage(status);
  }
  if (data.type === 'GET_QUEUE_STATUS') {
    event.waitUntil((async () => {
      const queued = await queueAll();
      const failed = await failedAll();
      const status = {
        type: 'OFFLINE_QUEUE_STATUS',
        queued: queued.length,
        failed: failed.length,
        failedItems: failed.map(item => ({
          id: item.id, method: item.method, url: item.url,
          failedAt: item.failedAt, status: item.lastStatus, message: item.lastError
        }))
      };
      event.ports?.[0]?.postMessage(status);
      event.source?.postMessage(status);
    })());
  }
  if (data.type === 'CLEAR_USER_CACHE') {
    activeToken = '';
    activeUserId = '';
    event.waitUntil(Promise.all([caches.delete(API_CACHE), notifyClients({ type: 'USER_CACHE_CLEARED' })]));
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.method === 'GET' && url.pathname.startsWith('/api/')) {
    if (url.pathname.startsWith('/api/auth/') || url.pathname.startsWith('/api/admin/')) return;
    event.respondWith(handleApiRead(request));
    return;
  }
  if (url.pathname.startsWith('/api/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
    event.respondWith(handleApiWrite(request));
    return;
  }
  if (request.method !== 'GET') return;
  if (url.pathname === '/modules/manifest.json') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      try {
        const response = await fetch(request, { cache: 'no-store' });
        if (!response.ok) return cached || response;
        const moduleManifest = await response.clone().json();
        const moduleAssets = Array.isArray(moduleManifest.precache) ? moduleManifest.precache : [];
        if (moduleAssets.length === 0) return cached || Response.error();
        let previousAssets = [];
        if (cached) {
          try {
            const previousManifest = await cached.clone().json();
            previousAssets = Array.isArray(previousManifest.precache) ? previousManifest.precache : [];
          } catch {}
        }
        await cacheAssetsInBatches(cache, moduleAssets);
        await cache.put(request, response.clone());
        for (const oldAsset of previousAssets) {
          if (!moduleAssets.includes(oldAsset)) await cache.delete(oldAsset);
        }
        return response;
      } catch {
        return cached || Response.error();
      }
    })());
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(async response => {
      if (response.ok) {
        caches.open(CACHE_NAME).then(cache => cache.put('/', response.clone()));
        return response;
      }
      if (response.status < 500) return response;
      return (await caches.match('/')) || response;
    }).catch(async () => (await caches.match('/')) || Response.error()));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
});
