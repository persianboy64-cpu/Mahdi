/* وضعیت: ابزار عیب‌یابی میزبان ویندوز آریا؛ پس از پایدارشدن صفحه، کنترل‌های Kashi/Arya و قاب‌های Base TextBox (.arya-modern-field) را فقط‌خواندنی ثبت می‌کند؛ هیچ استایل یا رفتار محصول را تغییر نمی‌دهد. تغییر این بخش نیازمند تأیید مالک پروژه است. */
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.IO.Compression;
using System.Net;
using System.Net.NetworkInformation;
using System.Reflection;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text;
using System.IO.Pipes;

namespace AryaContractorManagement;

public sealed partial class MainWindow
{
        private void ShowDiagnostics()
        {
            try
            {
                var consentChoice = FormMessageBox.Show(this,
                    "وضعیت ارسال گزارش فنی به سرور: " + (DiagnosticService.CloudEnabled ? "فعال" : "غیرفعال") +
                    "\n\nYes: فعال‌کردن ارسال ابری\nNo: غیرفعال‌کردن ارسال ابری\nCancel: ادامه به مرکز گزارش‌ها",
                    "تنظیم حریم خصوصی خطایابی", MessageBoxButtons.YesNoCancel, MessageBoxIcon.Information);
                if (consentChoice == DialogResult.Yes || consentChoice == DialogResult.No)
                {
                    DiagnosticService.SaveCloudConsent(consentChoice == DialogResult.Yes);
                    FormMessageBox.Show(this, consentChoice == DialogResult.Yes
                        ? "ارسال گزارش‌های فنی فعال شد."
                        : "ارسال ابری غیرفعال شد؛ گزارش محلی همچنان ثبت می‌شود.",
                        "مرکز خطایابی آریا", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }

                var cloudStatus = DiagnosticService.GetCloudStatus();
                var lastSuccessfulSend = DateTimeOffset.TryParse(cloudStatus.LastSuccessfulSendUtc, out var sentAt)
                    ? sentAt.ToLocalTime().ToString("yyyy/MM/dd HH:mm:ss")
                    : "هنوز ارسال موفقی ثبت نشده است";
                var lastError = string.IsNullOrWhiteSpace(cloudStatus.LastError)
                    ? "خطای ثبت‌شده‌ای وجود ندارد"
                    : cloudStatus.LastError;
                var choice = FormMessageBox.Show(this,
                    "گزارش محلی در این مسیر ذخیره می‌شود:\n" + DiagnosticService.DirectoryPath +
                    "\n\nوضعیت ارسال ابری: " + (cloudStatus.Enabled ? "فعال" : "غیرفعال") +
                    "\nنسخه برنامه: " + cloudStatus.AppVersion +
                    "\nآخرین ارسال موفق: " + lastSuccessfulSend +
                    "\nآخرین خطای ارسال: " + lastError +
                    "\nگزارش‌های در صف ارسال: " + cloudStatus.QueuedEvents +
                    "\n\nYes: ساخت بسته گزارش قابل تحلیل\nNo: بازکردن پوشه گزارش‌ها\nCancel: بستن",
                    "مرکز خطایابی آریا", MessageBoxButtons.YesNoCancel, MessageBoxIcon.Information);
                if (choice == DialogResult.Yes)
                {
                    var bundle = DiagnosticService.CreateBundle();
                    Process.Start(new ProcessStartInfo("explorer.exe", "/select,\"" + bundle + "\"") { UseShellExecute = true });
                }
                else if (choice == DialogResult.No)
                    Process.Start(new ProcessStartInfo(DiagnosticService.DirectoryPath) { UseShellExecute = true });
                DiagnosticService.Record("diagnostics.center.opened", new { action = choice.ToString(), cloudEnabled = DiagnosticService.CloudEnabled });
            }
            catch (Exception ex) { DiagnosticService.Exception("diagnostics.center", ex); }
        }

        private static int? SafeExitCode(Process? process)
        {
            try { return process is { HasExited: true } ? process.ExitCode : null; } catch { return null; }
        }

        private const string DiagnosticScript = """
        (() => {
          const send = (name, details = {}) => {
            try { chrome.webview.postMessage({ type: 'arya-diagnostic', name, details }); } catch {}
          };
          send('document.ready', { path: location.pathname });
          window.addEventListener('error', e => send('javascript.error', {
            message: String(e.message || 'unknown').slice(0, 800),
            source: e.filename ? e.filename.split('/').pop() : '',
            line: e.lineno || 0,
            column: e.colno || 0,
            stack: String(e.error && e.error.stack || '').slice(0, 1600)
          }));
          window.addEventListener('unhandledrejection', e => {
            const reason = e.reason;
            send('javascript.unhandled-rejection', {
              type: String(reason && reason.name || typeof reason).slice(0, 100),
              reason: String(reason && (reason.message || reason) || 'unknown').slice(0, 800),
              stack: String(reason && reason.stack || '').slice(0, 1600)
            });
          });
          document.addEventListener('click', e => {
            const el = e.target && e.target.closest ? e.target.closest('button,a,[role="button"],input[type="submit"]') : null;
            if (!el) return;
            send('ui.action', {
              tag: String(el.tagName || '').toLowerCase(),          id: String(el.id || '').slice(0, 80),
              role: String(el.getAttribute('role') || '').slice(0, 40),
              action: String(el.getAttribute('data-action') || el.getAttribute('aria-label') || '').slice(0, 100),
              path: location.pathname
            });
          }, true);
          document.addEventListener('submit', e => {
            const form = e.target;
            send('ui.form.submit', {
              formId: String(form && form.id || '').slice(0, 80),
              submitterId: String(e.submitter && e.submitter.id || '').slice(0, 80),
              path: location.pathname
            });
          }, true);
          document.addEventListener('change', e => {
            const el = e.target;
            if (!el || !el.matches || !el.matches('input,select,textarea')) return;
            send('ui.field.change', {
              fieldId: String(el.id || '').slice(0, 80),
              fieldType: String(el.type || el.tagName || '').toLowerCase().slice(0, 30),
              path: location.pathname
            });
          }, true);
          document.addEventListener('visibilitychange', () => send('window.visibility', { state: document.visibilityState, path: location.pathname }));
          // وضعیت: تشخیص فقط‌خواندنی رندر کنترل‌های Arya/Kashi در WebView2؛ هیچ استایل یا رفتاری اعمال نمی‌کند.
          const renderSnapshot = reason => {
            try {
              const rect = element => {
                const r = element.getBoundingClientRect();
                return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
              };
              const customPropertyNames = [
                '--arya-font-family', '--ui-font', '--k-font-sans',
                '--k-type-body-family', '--k-type-label-family', '--k-type-button-family'
              ];
              const readCustomProperties = element => {
                const computed = getComputedStyle(element);
                return Object.fromEntries(customPropertyNames.map(name => [
                  name, computed.getPropertyValue(name).trim()
                ]));
              };
              const style = element => {
                const s = getComputedStyle(element);
                return {
                  display: s.display, visibility: s.visibility, opacity: s.opacity,
                  position: s.position, zIndex: s.zIndex, boxSizing: s.boxSizing,
                  width: s.width, height: s.height, minWidth: s.minWidth, minHeight: s.minHeight,
                  fontFamily: s.fontFamily, fontSize: s.fontSize, lineHeight: s.lineHeight,
                  color: s.color, backgroundColor: s.backgroundColor,
                  borderColor: s.borderColor, borderRadius: s.borderRadius,
                  overflow: s.overflow, transform: s.transform,
                  customProperties: readCustomProperties(element)
                };
              };
              const describe = element => ({
                tag: element.tagName.toLowerCase(),
                id: String(element.id || '').slice(0, 80),
                className: typeof element.className === 'string' ? element.className.slice(0, 180) : '',
                rect: rect(element), style: style(element),
                scrollWidth: element.scrollWidth, scrollHeight: element.scrollHeight,
                clientWidth: element.clientWidth, clientHeight: element.clientHeight
              });
              const panelState = element => {
                const chain = [];
                let node = element;
                for (let depth = 0; node && depth < 10; depth++, node = node.parentElement) {
                  const role = node.getAttribute?.('role') || '';
                  const state = {
                    tag: String(node.localName || '').toLowerCase(),
                    id: String(node.id || '').slice(0, 80),
                    className: typeof node.className === 'string' ? node.className.slice(0, 160) : '',
                    role: role.slice(0, 40),
                    hidden: !!node.hidden || node.getAttribute?.('aria-hidden') === 'true',
                    ariaSelected: node.getAttribute?.('aria-selected'),
                    ariaExpanded: node.getAttribute?.('aria-expanded'),
                    dataState: node.getAttribute?.('data-state'),
                    rect: rect(node),
                    display: getComputedStyle(node).display,
                    visibility: getComputedStyle(node).visibility,
                    opacity: getComputedStyle(node).opacity
                  };
                  chain.push(state);
                }
                const tab = element.closest('[role="tabpanel"],[role="tab"],[data-state],[aria-hidden]');
                const panel = element.closest('[role="tabpanel"],[hidden],[aria-hidden="true"],[data-state="inactive"]');
                return {
                  ancestors: chain,
                  panel: panel ? {
                    tag: panel.localName, id: String(panel.id || '').slice(0, 80),
                    role: panel.getAttribute('role'), hidden: !!panel.hidden,
                    ariaHidden: panel.getAttribute('aria-hidden'),
                    dataState: panel.getAttribute('data-state'), rect: rect(panel),
                    display: getComputedStyle(panel).display,
                    visibility: getComputedStyle(panel).visibility
                  } : null,
                  nearestTabOrPanel: tab ? {
                    tag: tab.localName, id: String(tab.id || '').slice(0, 80),
                    role: tab.getAttribute('role'),
                    ariaSelected: tab.getAttribute('aria-selected'),
                    ariaExpanded: tab.getAttribute('aria-expanded'),
                    dataState: tab.getAttribute('data-state'),
                    hidden: !!tab.hidden, rect: rect(tab)
                  } : null
                };
              };
              const relevantCssProperties = new Set([
                'font-family','font-size','font-weight','line-height',
                'display','visibility','position','width','height',
                'min-width','min-height','max-width','max-height',
                'padding','padding-inline','padding-block','margin',
                'box-sizing','overflow','transform'
              ]);
              const cssProvenance = element => {
                const matched = [];
                const addRule = (sheetPath, selector, declarations) => {
                  const properties = {};
                  for (const property of relevantCssProperties) {
                    const value = declarations.getPropertyValue(property);
                    if (value) properties[property] = {
                      value: value.trim().slice(0, 160),
                      important: declarations.getPropertyPriority(property) === 'important'
                    };
                  }
                  if (Object.keys(properties).length && matched.length < 60)
                    matched.push({ sheet: sheetPath, selector: String(selector || '').slice(0, 240), properties });
                };
                const visitRules = (rules, sheetPath) => {
                  for (const rule of [...rules]) {
                    if (matched.length >= 60) return;
                    if (rule.selectorText && rule.style) {
                      try { if (element.matches(rule.selectorText)) addRule(sheetPath, rule.selectorText, rule.style); } catch {}
                    } else if (rule.cssRules) {
                      try { visitRules(rule.cssRules, sheetPath); } catch {}
                    }
                  }
                };
                for (const sheet of [...document.styleSheets].slice(0, 80)) {
                  const sheetPath = sheet.href ? new URL(sheet.href, location.href).pathname : 'inline';
                  try { if (!sheet.disabled && sheet.cssRules) visitRules(sheet.cssRules, sheetPath); } catch {}
                }
                if (element.style?.length) addRule('inline-style', 'element.style', element.style);
                return { matchedRules: matched, truncated: matched.length >= 60 };
              };
              const activePage = document.querySelector('.page.active');
              const controlRoot = activePage || document.body;
              const controlCandidates = [...controlRoot.querySelectorAll('*')]
                .filter(element => /^(arya|kashi)-/.test(element.localName) || element.classList?.contains('arya-modern-field'));
              const controls = controlCandidates
                .slice(0, 120)
                .map(element => ({
                  ...describe(element),
                  context: panelState(element),
                  cssProvenance: cssProvenance(element),
                  children: [...element.querySelectorAll('input,button,select,textarea,[role="button"]')]
                    .slice(0, 8).map(child => ({
                      ...describe(child), cssProvenance: cssProvenance(child)
                    }))
                }));
              const popupSelector = '#datePickerPopup,.arya-time-picker-popup,[role="dialog"],[role="listbox"],[data-state="open"],.k-popover,.k-calendar';
              const popups = [...document.querySelectorAll(popupSelector)]
                .filter(element => {
                  const r = element.getBoundingClientRect();
                  const s = getComputedStyle(element);
                  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
                }).slice(0, 12).map(describe);
              const stylesheets = [...document.styleSheets].slice(0, 80).map(sheet => {
                let ruleCount = null, accessError = false;
                try { ruleCount = sheet.cssRules?.length ?? 0; } catch { accessError = true; }
                return { href: sheet.href ? new URL(sheet.href, location.href).pathname : 'inline', disabled: sheet.disabled, ruleCount, accessError };
              });
              send('webview.control-render-snapshot', {
                reason, path: location.pathname,
                activePage: activePage ? {
                  id: String(activePage.id || '').slice(0, 100),
                  className: String(activePage.className || '').slice(0, 160)
                } : null,
                rootCustomProperties: readCustomProperties(document.documentElement),
                runtime: { userAgent: navigator.userAgent, devicePixelRatio: window.devicePixelRatio,
                  viewport: { width: innerWidth, height: innerHeight },
                  visualViewport: window.visualViewport ? { width: Math.round(visualViewport.width), height: Math.round(visualViewport.height), scale: visualViewport.scale } : null,
                  fontsStatus: document.fonts?.status ?? 'unknown' },
                document: { readyState: document.readyState, html: describe(document.documentElement), body: document.body ? describe(document.body) : null },
                stylesheets, controlCount: controlCandidates.length,
                controlsCaptured: controls.length,
                controlsTruncated: controlCandidates.length > controls.length,
                visibleControlCount: controls.filter(control =>
                  control.rect.width > 0 && control.rect.height > 0 &&
                  control.style.display !== 'none' && control.style.visibility !== 'hidden' &&
                  Number(control.style.opacity) > 0
                ).length,
                controls, popups
              });
            } catch (error) {
              send('webview.control-render-snapshot.error', { reason, message: String(error?.message || error).slice(0, 300) });
            }
          };
          let snapshotTimer = 0;
          let activePageTimer = 0;
          let lastActivePageKey = '';
          const scheduleRenderSnapshot = reason => {
            clearTimeout(snapshotTimer);
            snapshotTimer = setTimeout(() => renderSnapshot(reason), 350);
          };
          const scheduleActivePageSnapshot = () => {
            const page = document.querySelector('.page.active');
            if (!page) return;
            const pageKey = String(page.id || page.className || page.localName);
            if (pageKey === lastActivePageKey) return;
            lastActivePageKey = pageKey;
            clearTimeout(activePageTimer);
            activePageTimer = setTimeout(() => renderSnapshot('page-activated:' + pageKey), 1500);
          };
          const observeActivePages = () => {
            if (!document.documentElement || !window.MutationObserver) return;
            const pageObserver = new MutationObserver(scheduleActivePageSnapshot);
            pageObserver.observe(document.documentElement, {
              subtree: true, childList: true, attributes: true,
              attributeFilter: ['class', 'hidden', 'aria-hidden', 'data-state']
            });
            scheduleActivePageSnapshot();
          };
          const startDiagnostics = () => {
            setTimeout(() => renderSnapshot('dom-content-loaded'), 1000);
            observeActivePages();
          };
          if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', startDiagnostics, { once: true });
          } else {
            startDiagnostics();
          }
          window.addEventListener('load', () => setTimeout(() => renderSnapshot('window-load'), 1500), { once: true });
          document.addEventListener('click', event => {
            const target = event.target?.closest?.('arya-textbox,arya-time-picker,arya-calendar-picker,arya-combobox,arya-select,arya-date-picker,kashi-calendar,kashi-time-picker,button,[role="button"]');
            if (target) scheduleRenderSnapshot('after-ui-click:' + target.localName);
          }, true);
          window.addEventListener('resize', () => scheduleRenderSnapshot('window-resize'), { passive: true });

          const originalFetch = window.fetch;
          window.fetch = async function(...args) {
            const input = args[0];
            const raw = typeof input === 'string' ? input : input && input.url || '';
            let path = 'unknown';
            try { path = new URL(raw, location.href).pathname; } catch {}
            const method = String((args[1] && args[1].method) || (input && input.method) || 'GET').toUpperCase();
            const started = performance.now();
            try {
              const response = await originalFetch.apply(this, args);
              send('http.fetch', { method, path, status: response.status, elapsedMs: Math.round(performance.now() - started) });
              return response;
            } catch (error) {
              send('http.fetch.error', { method, path, elapsedMs: Math.round(performance.now() - started), message: String(error && error.message || error).slice(0, 250) });
              throw error;
            }
          };
        })();
        """;

        private sealed class UpdateManifest
        {
            public string Version { get; set; } = "";
            public string DownloadUrl { get; set; } = "";
            public string Sha256 { get; set; } = "";
            public string ReleaseNotes { get; set; } = "";
            public long SizeBytes { get; set; }
            public bool IsDelta { get; set; }
            public string DeltaFromVersion { get; set; } = "";
            public JsonElement DeltaFromVersions { get; set; }

            public IReadOnlyList<string> GetDeltaFromVersions()
            {
                if (DeltaFromVersions.ValueKind == JsonValueKind.String)
                {
                    var single = DeltaFromVersions.GetString();
                    return string.IsNullOrWhiteSpace(single) ? [] : [single];
                }
                if (DeltaFromVersions.ValueKind == JsonValueKind.Array)
                    return DeltaFromVersions.EnumerateArray()
                        .Where(item => item.ValueKind == JsonValueKind.String)
                        .Select(item => item.GetString()!)
                        .Where(value => !string.IsNullOrWhiteSpace(value))
                        .ToArray();
                return [];
            }
            public string FullDownloadUrl { get; set; } = "";
            public string FullSha256 { get; set; } = "";
            public long FullSizeBytes { get; set; }
        }
}
