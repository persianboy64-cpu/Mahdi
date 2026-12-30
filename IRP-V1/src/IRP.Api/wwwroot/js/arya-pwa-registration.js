/* وضعیت: راه‌اندازی Service Worker و ارتباط PWA؛ انتقال ساختاری بدون تغییر رفتار. تغییر بعدی نیازمند تأیید مالک پروژه است. */

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
 window.addEventListener('load', async () => {
  try {
   const registration = await navigator.serviceWorker.register('/sw.js');
   await navigator.serviceWorker.ready;
   notifyServiceWorkerAuth();
   navigator.serviceWorker.addEventListener('controllerchange', notifyServiceWorkerAuth);
   window.addEventListener('online', () => navigator.serviceWorker.controller?.postMessage({type:'FLUSH_QUEUE'}));
   navigator.serviceWorker.addEventListener('message', event => {
    const data=event.data||{};
    if(data.type==='OFFLINE_QUEUED')toast('ارتباط قطع است؛ عملیات در صف آفلاین ذخیره شد و پس از اتصال ارسال می‌شود.');
    if(data.type==='OFFLINE_SYNC_FINISHED'&&data.completed)toast('همگام‌سازی انجام شد؛ عملیات ارسال‌شده: '+fmt(data.completed));
    if(data.type==='OFFLINE_SYNC_REJECTED')toast('یکی از عملیات‌های آفلاین به دلیل اعتبارسنجی سرور پذیرفته نشد؛ شناسه صف: '+data.id);
   });
   if(token)(registration.active||registration.waiting||registration.installing)?.postMessage({type:'AUTH_TOKEN',token});
  } catch {}
 });
}
