/* وضعیت: آزمون مرورگر کنترل‌های Arya/Kashi در 390 و 1280 پیکسل، تم روشن/تاریک و صفحه‌کلید؛ فقط رابط را آزمایش می‌کند و دادهٔ محصول را تغییر نمی‌دهد. تغییر بعدی نیازمند تأیید مالک پروژه است. */
import fs from "node:fs";

const reportPath = process.argv[2];
if (!reportPath || !fs.existsSync(reportPath)) {
  throw new Error("WebView2 UI automation report is missing.");
}

const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
const pages = ["dashboard", "weight", "hours", "fuel", "finance", "records", "devices", "contractors", "rates", "reports"];
const responsiveResults = [];
const keyboardResults = [];
const settingsResults = [];
const runtimeErrors = [];
const pending = new Map();
let socket;
let nextId = 0;

function command(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("DevTools command timed out: " + method));
    }, 15000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await command("Runtime.evaluate", {
    expression, returnByValue: true, awaitPromise: true
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || "WebView2 evaluation failed.");
  }
  return result.result?.value;
}

async function waitFor(check, timeoutMs, description) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error("Timed out waiting for " + description);
}

async function connect() {
  let response = null;
  let lastError = null;
  const deadline = Date.now() + 30000;
  while (!response && Date.now() < deadline) {
    try {
      response = await fetch("http://127.0.0.1:9222/json");
    } catch (error) {
      lastError = error;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  if (!response) {
    throw new Error("WebView2 DevTools endpoint unavailable: " + (lastError?.message || "unknown connection error"));
  }
  if (!response.ok) throw new Error("WebView2 DevTools returned HTTP " + response.status);
  const targets = await response.json();
  const target = targets.find(item => item.type === "page" && item.webSocketDebuggerUrl);
  if (!target) throw new Error("No WebView2 page target was exposed.");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out connecting to WebView2 DevTools.")), 15000);
    socket.addEventListener("open", () => { clearTimeout(timer); resolve(); }, { once: true });
    socket.addEventListener("error", () => { clearTimeout(timer); reject(new Error("WebView2 DevTools WebSocket connection failed.")); }, { once: true });
  });
  socket.addEventListener("message", event => {
    let message;
    try { message = JSON.parse(String(event.data)); } catch { return; }
    if (message.method === "Runtime.exceptionThrown") {
      runtimeErrors.push({
        type: "exception",
        text: message.params?.exceptionDetails?.text || message.params?.exceptionDetails?.exception?.description || "Uncaught WebView2 exception"
      });
    }
    if (message.method === "Log.entryAdded" && message.params?.entry?.level === "error") {
      runtimeErrors.push({
        type: "console",
        text: message.params.entry.text || message.params.entry.url || "Console error"
      });
    }
    if (!message.id || !pending.has(message.id)) return;
    const entry = pending.get(message.id);
    pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.error) entry.reject(new Error(message.error.message || JSON.stringify(message.error)));
    else entry.resolve(message.result || {});
  });
  await command("Runtime.enable");
  await command("Log.enable");
}

async function run() {
  await connect();
  const originalTheme = await evaluate("document.documentElement.dataset.theme || 'light'");
  const originalViewport = await evaluate("({width:innerWidth,height:innerHeight})");

  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    await command("Emulation.setDeviceMetricsOverride", {
      width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: false
    });
    for (const theme of ["light", "dark"]) {
      await evaluate("document.documentElement.dataset.theme = " + JSON.stringify(theme) + "; true");
      for (const key of pages) {
        const pageId = "page-" + key;
        await evaluate("(function(){const button=document.querySelector('button[data-page=" + JSON.stringify(key) + "]');if(!button)throw new Error('Navigation button missing: " + key + "');button.click();return true;})()");
        await waitFor(async () => await evaluate("document.querySelector('.page.active')?.id || ''") === pageId, 5000, "responsive page " + pageId);
        await new Promise(resolve => setTimeout(resolve, 350));
        const audit = await evaluate("(function(){const page=document.getElementById(" + JSON.stringify(pageId) + ");const controls=Array.from(page.querySelectorAll('arya-select,arya-combobox,arya-calendar-picker,arya-time-picker,arya-file-upload'));const candidates=controls.filter(element=>{const style=getComputedStyle(element);return style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)>0;});const visible=candidates.filter(element=>{const rect=element.getBoundingClientRect();return rect.width>0&&rect.height>0;});const invalid=candidates.filter(element=>{const rect=element.getBoundingClientRect();return rect.width<=0||rect.height<=0;});return {page:page.id,viewport:{width:innerWidth,height:innerHeight},theme:document.documentElement.dataset.theme,controlCount:controls.length,visibleControlCount:visible.length,invalid:invalid.map(element=>({tag:element.localName,id:element.id,rect:(()=>{const r=element.getBoundingClientRect();return {width:r.width,height:r.height};})()})),fontFamilies:Array.from(new Set(visible.map(element=>getComputedStyle(element).fontFamily))),horizontalOverflow:document.documentElement.scrollWidth>innerWidth+2};})()");
        responsiveResults.push({ ...audit, requestedViewport: viewport });
        if (audit.invalid.length) {
          throw new Error("Collapsed controls at " + viewport.width + "px / " + theme + " / " + pageId + ": " + JSON.stringify(audit.invalid));
        }
        if (audit.visibleControlCount && !audit.fontFamilies.some(family => family.includes("Kashi"))) {
          throw new Error("Kashi font missing from visible controls at " + viewport.width + "px / " + theme + " / " + pageId);
        }
      }
    }
  }

  await command("Emulation.clearDeviceMetricsOverride");
  await evaluate("document.documentElement.dataset.theme = " + JSON.stringify(originalTheme) + "; true");
  await evaluate("(function(){document.querySelector('button[data-page=weight]')?.click();return true;})()");
  await waitFor(async () => await evaluate("document.querySelector('.page.active')?.id || ''") === "page-weight", 5000, "keyboard test page");
  await new Promise(resolve => setTimeout(resolve, 350));
  await evaluate("(function(){const control=document.querySelector('#page-weight arya-select button[role=combobox]');if(!control)throw new Error('Keyboard select control not found');control.focus();return true;})()");
  await command("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await command("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await waitFor(async () => await evaluate("document.querySelector('#page-weight arya-select button[role=combobox]')?.getAttribute('aria-expanded') === 'true'"), 4000, "keyboard select opening");
  keyboardResults.push({ control: "select", key: "Enter", opened: true });
  await command("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await command("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await waitFor(async () => await evaluate("document.querySelector('#page-weight arya-select button[role=combobox]')?.getAttribute('aria-expanded') !== 'true'"), 4000, "keyboard select closing");
  keyboardResults[0].closed = true;

  await evaluate("(function(){document.querySelector('button[data-page=settings]')?.click();return true;})()");
  await waitFor(async () => await evaluate("document.querySelector('.page.active')?.id || ''") === "page-settings", 5000, "settings audit page");
  await evaluate("openSettingsDetail('appearance'); true");
  await waitFor(async () => await evaluate("!document.getElementById('settingsDetailAppearance')?.hidden"), 5000, "appearance settings panel");
  await new Promise(resolve => setTimeout(resolve, 350));
  const settingsAudit = await evaluate("(function(){const control=document.getElementById('uiFontFamily');const rect=control?.getBoundingClientRect();const style=control?getComputedStyle(control):null;const expected=String.fromCharCode(39)+'Kashi'+String.fromCharCode(39)+',Tahoma,Arial,sans-serif';return {panelVisible:!document.getElementById('settingsDetailAppearance')?.hidden,controlVisible:!!control&&!!rect&&rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden',selectedFont:control?.value||null,kashiOption:!!control&&Array.from(control.querySelectorAll('option')).some(option=>option.value===expected),fontFamily:style?.fontFamily||null,rect:rect?{width:rect.width,height:rect.height}:null};})()");
  settingsResults.push(settingsAudit);
  if (!settingsAudit.panelVisible || !settingsAudit.controlVisible || !settingsAudit.kashiOption || !settingsAudit.selectedFont.includes('Kashi') || !settingsAudit.fontFamily.includes('Kashi')) {
    throw new Error("Kashi font setting is not correctly displayed or selected: " + JSON.stringify(settingsAudit));
  }

  if (!settingsAudit.panelVisible || !settingsAudit.controlVisible || !settingsAudit.kashiOption || settingsAudit.selectedFont !== \\\"'Kashi',Tahoma,Arial,sans-serif\\\" || !settingsAudit.fontFamily.includes('Kashi')) {
    throw new Error("Kashi font setting is not correctly displayed or selected: " + JSON.stringify(settingsAudit));
  }

  report.responsiveResults = responsiveResults;
  report.keyboardResults = keyboardResults;
  report.settingsResults = settingsResults;
  report.runtimeErrors = runtimeErrors;
  report.responsiveStatus = "passed";
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
}

try {
  await run();
  console.log("WebView2 responsive audit passed: " + responsiveResults.length + " viewport/theme/page checks; keyboard Enter/Escape passed; runtime errors: " + runtimeErrors.length);
} catch (error) {
  report.responsiveResults = responsiveResults;
  report.keyboardResults = keyboardResults;
  report.settingsResults = settingsResults;
  report.runtimeErrors = runtimeErrors;
  report.responsiveStatus = "failed";
  report.responsiveError = String(error.stack || error);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.error(error.stack || error);
  process.exitCode = 1;
} finally {
  try { socket?.close(); } catch {}
}
