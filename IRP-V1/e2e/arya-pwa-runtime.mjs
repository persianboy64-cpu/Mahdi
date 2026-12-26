// وضعیت: آزمون Runtime نصب، فعال‌سازی، پاک‌سازی کش قدیمی و استفاده آفلاین PWA آریا؛ تغییر بعدی فقط با تأیید مالک پروژه.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { resolve, extname, sep } from "node:path";
import { chromium } from "playwright";

const root = resolve("IRP-V1/src/IRP.Api/wwwroot");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg"
};

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    if (pathname === "/_pwa-runtime-test.html") {
      response.writeHead(200, { "Content-Type": mime[".html"], "Cache-Control": "no-store" });
      response.end("<!doctype html><html lang='fa'><meta charset='utf-8'><title>PWA runtime test</title><body>runtime</body></html>");
      return;
    }
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const file = resolve(root, relative);
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403); response.end("Forbidden"); return;
    }
    const body = await fs.readFile(file);
    response.writeHead(200, {
      "Content-Type": mime[extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    response.end(body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
  }
});

await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ headless: true });
let serverClosed = false;
try {
  const context = await browser.newContext({ serviceWorkers: "allow" });
  const page = await context.newPage();
  await page.goto(origin + "/_pwa-runtime-test.html", { waitUntil: "load" });

  await page.evaluate(async () => {
    const stale = await caches.open("arya-shell-v86");
    await stale.put(new Request(location.origin + "/stale-marker"), new Response("stale"));
  });

  const registration = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.register("/sw.js");
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => setTimeout(() => reject(new Error("Service Worker install timed out")), 30000))
    ]);
    return { scope: reg.scope };
  });
  assert.ok(registration.scope.endsWith("/"), "Service Worker scope must cover the app shell");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller && navigator.serviceWorker.controller.state === "activated", null, { timeout: 15000 });

  const installed = await page.evaluate(async () => {
    const keys = await caches.keys();
    const shell = await caches.open("arya-shell-v89");
    const has = async path => !!(await shell.match(new Request(location.origin + path)));
    const channel = new MessageChannel();
    const version = new Promise(resolve => {
      channel.port1.onmessage = event => resolve(event.data);
      navigator.serviceWorker.controller.postMessage({ type: "GET_APP_VERSION" }, [channel.port2]);
    });
    return {
      keys,
      core: await has("/controls/core.js?v=1.0.1"),
      modernControls: await has("/js/modern-controls-v2.js?v=2.0.17"),
      text: await has("/controls/text.js?v=1.0.3"),
      date: await has("/controls/date.js?v=1.0.6"),
      time: await has("/controls/time.js?v=1.0.2"),
      manifest: await has("/modules/manifest.json?v=1.0.25"),
      version: await version
    };
  });

  assert.ok(installed.keys.includes("arya-shell-v89"), "Current shell cache must exist");
  assert.ok(!installed.keys.includes("arya-shell-v86"), "Activation must delete the stale shell cache");
  assert.ok(installed.core, "Core control asset must be precached");
  assert.ok(installed.modernControls, "ModernControls bundle must be precached");
  assert.ok(installed.text && installed.date && installed.time, "DateTime TextBox and picker modules must be precached");
  assert.ok(installed.manifest, "Current module manifest must be precached");
  assert.equal(installed.version?.shellVersion, "arya-shell-v89", "Service Worker must report the active shell version");

  await new Promise(resolveClose => {
    server.close(() => resolveClose());
    server.closeAllConnections?.();
  });
  serverClosed = true;

  const offlineAsset = await page.evaluate(async () => {
    const response = await fetch("/controls/core.js?v=1.0.1");
    const body = await response.text();
    return { ok: response.ok, status: response.status, hasCore: body.includes("AryaControlsCore") };
  });
  assert.equal(offlineAsset.ok, true, "Cached control asset must load while offline");
  assert.equal(offlineAsset.hasCore, true, "Offline control asset must contain the shared core");
  const offlineDateTime = await page.evaluate(async () => {
    const response = await fetch("/controls/text.js?v=1.0.3");
    const body = await response.text();
    return { ok: response.ok, hasDateTime: body.includes("formatJalaliDateTime"), hasCurrency: body.includes('currency:"money"'), hasPercentage: body.includes('percentage:"decimal"') };
  });
  assert.equal(offlineDateTime.ok && offlineDateTime.hasDateTime && offlineDateTime.hasCurrency && offlineDateTime.hasPercentage, true, "DateTime, Currency and Percentage TextBox behaviors must remain available offline");

  await page.reload({ waitUntil: "domcontentloaded", timeout: 20000 });
  const offlineShell = await page.evaluate(() => ({
    title: document.title,
    controlled: !!navigator.serviceWorker.controller
  }));
  assert.match(offlineShell.title, /سامانه هوشمند مدیریت پیمانکار آریا/, "Cached app shell must load while offline");
  assert.equal(offlineShell.controlled, true, "Offline app shell must remain controlled by the Service Worker");

  console.log("Arya PWA runtime: install, activate, stale-cache cleanup, version handshake, precache and offline fallback passed.");
} finally {
  if (!serverClosed) await new Promise(resolveClose => {
    server.close(() => resolveClose());
    server.closeAllConnections?.();
  });
  await browser.close();
}
