$version = "1.1.$env:ARYA_RUN_NUMBER"
$installer = Join-Path $PWD "Arya-Setup-Windows-x64-v$version.exe"
$installDir = Join-Path $env:RUNNER_TEMP "Arya-Install-Smoke"
if (!(Test-Path -LiteralPath $installer -PathType Leaf)) { throw "Windows installer is missing: $installer" }
# وضعیت: smoke test رضایت حریم خصوصی را فقط در پروفایل موقت Runner از قبل رد می‌کند تا پنجره تعاملی مانع راه‌اندازی نشود؛ ارسال ابری خاموش می‌ماند.
$localAppData = [Environment]::GetFolderPath([Environment+SpecialFolder]::LocalApplicationData)
$env:LOCALAPPDATA = $localAppData
$diagnosticsDir = Join-Path $localAppData "AryaContractorManagement\Diagnostics"
$postgresDataDir = Join-Path $localAppData "AryaContractorManagement\PostgreSQLData"
New-Item -ItemType Directory -Force $diagnosticsDir | Out-Null
'{"enabled":false}' | Set-Content -LiteralPath (Join-Path $diagnosticsDir "cloud-consent.json") -Encoding utf8
$env:ARYA_DIAGNOSTICS_DIR = $diagnosticsDir
$env:ARYA_POSTGRES_DATA_DIR = $postgresDataDir
"ARYA_DIAGNOSTICS_DIR=$diagnosticsDir" | Out-File -FilePath $env:GITHUB_ENV -Encoding utf8 -Append
"ARYA_POSTGRES_DATA_DIR=$postgresDataDir" | Out-File -FilePath $env:GITHUB_ENV -Encoding utf8 -Append
# وضعیت: WebView2 فقط در همین Runner برای کنترل خودکار رابط، درگاه DevTools موقت می‌گیرد؛ برنامه و رفتار محصول تغییر نمی‌کند.
# وضعیت: تنظیم DevTools برای این میزبان از طریق policy مخصوص Arya اعمال می‌شود تا هنگام CreateAsync قابل‌خواندن باشد.
$install = Start-Process -FilePath $installer -ArgumentList @(
  "/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/SP-", "/DIR=$installDir"
) -PassThru
if (-not $install.WaitForExit(240000)) {
  Stop-Process -Id $install.Id -Force -ErrorAction SilentlyContinue
  throw "Silent installation did not finish within 240 seconds."
}
if ($install.ExitCode -ne 0) { throw "Silent installation failed with exit code $($install.ExitCode)." }
$appExe = Join-Path $installDir "AryaContractorManagement.exe"
if (!(Test-Path -LiteralPath $appExe -PathType Leaf)) { throw "Installed desktop executable is missing: $appExe" }
$deadline = (Get-Date).AddSeconds(45)
$appProcess = $null
do {
  $appProcess = Get-CimInstance Win32_Process -Filter "Name='AryaContractorManagement.exe'" |
    Where-Object { $_.ExecutablePath -ieq $appExe } |
    Select-Object -First 1
  if ($appProcess) { break }
  Start-Sleep -Seconds 2
} while ((Get-Date) -lt $deadline)
if (-not $appProcess) { throw "Installed Arya desktop process did not start within 45 seconds." }
# وضعیت: برنامه نصب‌شده با runasoriginaluser اجرا شده است؛ برای انتقال قطعی متغیر DevTools، نمونه نصب‌کننده بسته و از Runner دوباره اجرا می‌شود.
& taskkill.exe /PID $appProcess.ProcessId /T /F | Out-Null
Start-Sleep -Seconds 2
Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
$webView2Policy = "HKCU:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments"
New-Item -Path $webView2Policy -Force | Out-Null
New-ItemProperty -Path $webView2Policy -Name "AryaContractorManagement.exe" -Value "--remote-debugging-port=9222 --remote-allow-origins=*" -PropertyType String -Force | Out-Null
$machineWebView2Policy = "HKLM:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments"
New-Item -Path $machineWebView2Policy -Force | Out-Null
New-ItemProperty -Path $machineWebView2Policy -Name "AryaContractorManagement.exe" -Value "--remote-debugging-port=9222 --remote-allow-origins=*" -PropertyType String -Force | Out-Null
Write-Host ("WebView2 user policy: " + (Get-ItemProperty -Path $webView2Policy -Name "AryaContractorManagement.exe")."AryaContractorManagement.exe")
Write-Host ("WebView2 machine policy: " + (Get-ItemProperty -Path $machineWebView2Policy -Name "AryaContractorManagement.exe")."AryaContractorManagement.exe")
$launchedApp = Start-Process -FilePath $appExe -PassThru
$appProcess = [pscustomobject]@{ ProcessId = $launchedApp.Id }
Start-Sleep -Seconds 5
$running = Get-Process -Id $appProcess.ProcessId -ErrorAction SilentlyContinue
if (-not $running) { throw "Installed Arya desktop process exited during startup." }

# وضعیت: آزمون WebView2 فقط‌خواندنی؛ وجود snapshot واقعی موتور و اطلاعات layout را تأیید می‌کند.
# وضعیت: snapshot فقط از پوشه‌ای خوانده می‌شود که پیش از اجرای برنامه برای گزارش‌های محلی آماده شده است.
Write-Host "WebView2 diagnostics directory: $diagnosticsDir"
# وضعیت: مهلت انتظار snapshot باید زمان مجاز initdb و راه‌اندازی PostgreSQL محلی را نیز پوشش دهد.
$diagnosticDeadline = (Get-Date).AddSeconds(420)
$renderSnapshot = $null
do {
  if (Test-Path -LiteralPath $diagnosticsDir) {
    $renderSnapshot = Get-ChildItem -LiteralPath $diagnosticsDir -Filter "*.jsonl" -File |
      Sort-Object LastWriteTime |
      ForEach-Object {
        Get-Content -LiteralPath $_.FullName -ErrorAction SilentlyContinue |
          ForEach-Object { try { $_ | ConvertFrom-Json -ErrorAction Stop } catch { $null } }
      } |
      Where-Object { $_ -and $_.eventName -eq "web.webview.control-render-snapshot" } |
      Select-Object -Last 1
  }
  if (-not $renderSnapshot) { Start-Sleep -Seconds 2 }
} while (-not $renderSnapshot -and (Get-Date) -lt $diagnosticDeadline)

if (-not $renderSnapshot) { throw "WebView2 did not emit a control rendering snapshot within 420 seconds; inspect the retained application and PostgreSQL logs." }
if ($renderSnapshot.details.runtime.userAgent -notmatch "Edg/") { throw "Rendering snapshot does not identify the WebView2 Edge engine." }
if ($renderSnapshot.details.runtime.viewport.width -lt 1 -or $renderSnapshot.details.runtime.viewport.height -lt 1) {
  throw "WebView2 rendering snapshot has an invalid viewport."
}
if (@($renderSnapshot.details.stylesheets).Count -lt 1) { throw "WebView2 rendering snapshot did not report stylesheets." }
# وضعیت: پیمایش صفحات و بازکردن Popupها فقط از طریق کلیک DOM در WebView2 آزمایش می‌شود؛ هیچ فایل برنامه یا منطق محصول تغییر نمی‌کند.
$automationScript = Join-Path $env:RUNNER_TEMP "arya-webview2-ui-automation.mjs"
@'
import fs from "node:fs";
import path from "node:path";

const diagnosticsDir = process.argv[2];
const reportPath = process.argv[3];
const pages = [];
const popupResults = [];
const pageResults = [];
let fontAudit = null;
let socket;
let nextId = 0;
const pending = new Map();

function saveReport(status, error = null) {
  fs.writeFileSync(reportPath, JSON.stringify({
    status, pages, pageResults, popupResults, fontAudit,
    error: error ? String(error.stack || error) : null,
    generatedAt: new Date().toISOString()
  }, null, 2));
}

function readSnapshots() {
  if (!fs.existsSync(diagnosticsDir)) return [];
  return fs.readdirSync(diagnosticsDir)
    .filter(name => name.endsWith(".jsonl"))
    .flatMap(name => fs.readFileSync(path.join(diagnosticsDir, name), "utf8")
      .split(/\r?\n/)
      .filter(Boolean)
      .flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } }))
    .filter(item => item.eventName === "web.webview.control-render-snapshot");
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
    throw new Error("WebView2 DevTools endpoint was not available after 30 seconds: " + (lastError?.message || "unknown connection error"));
  }
  if (!response.ok) throw new Error("WebView2 DevTools endpoint returned HTTP " + response.status);
  const targets = await response.json();
  const target = targets.find(item => item.type === "page" && item.webSocketDebuggerUrl);
  if (!target) throw new Error("No WebView2 page target was exposed on DevTools.");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out connecting to WebView2 DevTools.")), 15000);
    socket.addEventListener("open", () => { clearTimeout(timer); resolve(); }, { once: true });
    socket.addEventListener("error", () => { clearTimeout(timer); reject(new Error("WebView2 DevTools WebSocket connection failed.")); }, { once: true });
  });
  socket.addEventListener("message", event => {
    let message;
    try { message = JSON.parse(String(event.data)); } catch { return; }
    if (!message.id || !pending.has(message.id)) return;
    const entry = pending.get(message.id);
    pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.error) entry.reject(new Error(message.error.message || JSON.stringify(message.error)));
    else entry.resolve(message.result || {});
  });
  await command("Runtime.enable");
}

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
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error("Timed out waiting for " + description);
}

async function run() {
  await connect();
  fontAudit = await evaluate("(async function(){await document.fonts.ready;const faces=Array.from(document.fonts).filter(face=>face.family==='Kashi').map(face=>({family:face.family,status:face.status,weight:face.weight}));const response=await fetch('/vendor/kashi/fonts/Main/Kashi/Webfonts/Kashi-Variable.woff2',{method:'HEAD',cache:'no-store'});return {faces,check:document.fonts.check('16px Kashi'),fileStatus:response.status,contentLength:response.headers.get('content-length'),uiFont:getComputedStyle(document.documentElement).getPropertyValue('--ui-font').trim(),bodyFont:getComputedStyle(document.body).fontFamily};})()");
  if (fontAudit.fileStatus !== 200 || !fontAudit.check || !fontAudit.faces.some(face => face.status === "loaded") || !fontAudit.uiFont.includes("Kashi") || !fontAudit.bodyFont.includes("Kashi")) {
    throw new Error("Kashi font did not load correctly: " + JSON.stringify(fontAudit));
  }
  const discovered = await evaluate("Array.from(new Set(Array.from(document.querySelectorAll('button[data-page]')).map(button => button.getAttribute('data-page')).filter(key => key && document.getElementById('page-' + key))))");
  pages.push(...(discovered || []));
  if (pages.length < 8) throw new Error("Expected at least 8 navigable content pages; found " + pages.length);

  for (const key of pages) {
    const pageId = "page-" + key;
    await evaluate("(function(){const button=document.querySelector('button[data-page=\"" + key + "\"]');if(!button)throw new Error('Navigation button missing: " + key + "');button.click();return true;})()");
    await waitFor(async () => {
      const activeId = await evaluate("document.querySelector('.page.active')?.id || ''");
      if (activeId !== pageId) return false;
      return readSnapshots().some(item =>
        item.details?.reason === "page-activated:" + pageId &&
        item.details?.activePage?.id === pageId
      );
    }, 20000, "active-page snapshot for " + pageId);
    const snapshot = readSnapshots().filter(item =>
      item.details?.reason === "page-activated:" + pageId
    ).at(-1);
    pageResults.push({
      page: pageId,
      snapshot: true,
      controlCount: snapshot?.details?.controlCount ?? null,
      viewport: snapshot?.details?.runtime?.viewport ?? null
    });

    const categories = [
      {
        name: "calendar",
        selector: "arya-calendar-picker button.date-open-btn",
        popup: "#datePickerPopup[role='dialog']",
        close: "button.date-open-btn",
        expanded: "input.date-display"
      },
      {
        name: "time",
        selector: "arya-time-picker button.arya-time-open-btn",
        popup: ".arya-time-picker-popup[role='dialog']",
        close: "button.k-datepicker__toggle",
        expanded: "input[aria-haspopup='dialog']"
      },
      {
        name: "combobox",
        selector: "arya-combobox input[role='combobox']",
        popup: "arya-combobox [role='listbox']",
        close: "button.k-combobox__toggle",
        expanded: "input[role='combobox']"
      },
      {
        name: "select",
        selector: "arya-select button[role='combobox']",
        popup: "arya-select [role='listbox']",
        close: "button.k-select__control",
        expanded: "button.k-select__control"
      }
    ];

    for (const category of categories) {
      const result = await evaluate("(async function(){const page=document.getElementById('" + pageId + "');const controls=Array.from(page.querySelectorAll(" + JSON.stringify(category.selector) + ")).filter(element=>{const rect=element.getBoundingClientRect();return rect.width>0&&rect.height>0&&getComputedStyle(element).visibility!=='hidden'&&!element.disabled;});if(!controls.length)return {state:'not-present'};const control=controls[0];const host=control.closest('arya-calendar-picker,arya-time-picker,arya-combobox,arya-select');const isTime=" + JSON.stringify(category.name) + "==='time';const popupSelector=" + JSON.stringify(category.popup) + ";const expandedSelector=" + JSON.stringify(category.expanded) + ";control.click();let popup=null;let rect=null;let expanded=false;const deadline=Date.now()+4000;while(Date.now()<deadline){popup=host?.querySelector(popupSelector);rect=popup?.getBoundingClientRect();expanded=host?.querySelector(expandedSelector)?.getAttribute('aria-expanded')==='true';const clockReady=!isTime||(!!popup?.querySelector('kashi-time-clock .k-clock__dial')&&!!popup?.querySelector('.arya-time-picker-footer'));if(popup&&expanded&&clockReady&&rect&&rect.width>0&&rect.height>=(isTime?100:1))break;await new Promise(resolve=>setTimeout(resolve,50));}rect=popup?.getBoundingClientRect();expanded=host?.querySelector(expandedSelector)?.getAttribute('aria-expanded')==='true';const minHeight=isTime?100:1;const visible=!!popup&&!popup.hidden&&getComputedStyle(popup).display!=='none'&&getComputedStyle(popup).visibility!=='hidden'&&!!rect&&rect.width>0&&rect.height>=minHeight;const clockReady=!isTime||(!!popup?.querySelector('kashi-time-clock .k-clock__dial')&&!!popup?.querySelector('.arya-time-picker-footer'));const details={state:expanded&&visible&&clockReady?'opened':'failed',expanded,visible,clockReady,minPopupHeight:minHeight,control:{tag:control.tagName.toLowerCase(),className:String(control.className||'').slice(0,100),rect:{x:Math.round(control.getBoundingClientRect().x),y:Math.round(control.getBoundingClientRect().y),width:Math.round(control.getBoundingClientRect().width),height:Math.round(control.getBoundingClientRect().height)}},popup:popup?{tag:popup.tagName.toLowerCase(),className:String(popup.className||'').slice(0,140),role:popup.getAttribute('role'),rect:{x:Math.round(rect.x),y:Math.round(rect.y),width:Math.round(rect.width),height:Math.round(rect.height)},display:getComputedStyle(popup).display,visibility:getComputedStyle(popup).visibility}:null};control.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));return details;})()");
      popupResults.push({ page: pageId, category: category.name, ...result });
    }
  }

  for (const category of ["calendar", "time", "combobox", "select"]) {
    const opened = popupResults.filter(item => item.category === category && item.state === "opened").length;
    if (opened < 1) throw new Error("No " + category + " popup was successfully opened and measured.");
  }
  saveReport("passed");
}

try {
  await run();
  console.log("WebView2 UI automation passed: " + pages.length + " pages; " +
    popupResults.filter(item => item.state === "opened").length + " popup openings verified.");
} catch (error) {
  saveReport("failed", error);
  console.error(error.stack || error);
  process.exitCode = 1;
} finally {
  try { socket?.close(); } catch {}
}
'@ | Set-Content -LiteralPath $automationScript -Encoding utf8
# وضعیت: اسکریپت اتوماسیون پیش از اتصال به WebView2 از نظر نحو JavaScript بررسی می‌شود.
node --check $automationScript
if ($LASTEXITCODE -ne 0) { throw "WebView2 UI automation script has a JavaScript syntax error." }
# وضعیت: پیش از اتصال CDP، آرگومان‌های واقعی فرایند WebView2 و listener پورت تشخیصی ثبت می‌شوند.
$webviewProcesses = @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" -ErrorAction SilentlyContinue |
  Select-Object ProcessId, ParentProcessId, CommandLine)
Write-Host ("WebView2 process diagnostics: " + ($webviewProcesses | ConvertTo-Json -Depth 3 -Compress))
$debugListeners = @(Get-NetTCPConnection -LocalPort 9222 -State Listen -ErrorAction SilentlyContinue |
  Select-Object LocalAddress, LocalPort, OwningProcess)
Write-Host ("WebView2 DevTools listener diagnostics: " + ($debugListeners | ConvertTo-Json -Depth 3 -Compress))
$automationReport = Join-Path $env:RUNNER_TEMP "arya-webview2-ui-automation.json"
node $automationScript $diagnosticsDir $automationReport
if ($LASTEXITCODE -ne 0) { throw "WebView2 page and popup automation failed; see arya-webview2-ui-automation.json." }
Write-Host "WebView2 page and popup automation report: $automationReport"
Write-Host "Installed Arya desktop launched successfully from $appExe (PID $($appProcess.ProcessId))."
Stop-Process -Id $appProcess.ProcessId -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

# وضعیت: پیش از حذف نصب، سرویس PostgreSQL متوقف می‌شود تا آزمون حفظ پوشه داده مستقل از فایل‌های در حال استفاده باشد.
if (!(Test-Path -LiteralPath (Join-Path $postgresDataDir "PG_VERSION") -PathType Leaf)) {
  throw "Installed desktop did not create its local PostgreSQL data directory."
}
$pgCtl = Join-Path $installDir "PostgreSQL\pgsql\bin\pg_ctl.exe"
if (!(Test-Path -LiteralPath $pgCtl -PathType Leaf)) { throw "Installed PostgreSQL pg_ctl.exe is missing." }
& $pgCtl -D $postgresDataDir status | Out-Null
$pgStatus = $LASTEXITCODE
if ($pgStatus -eq 0) {
  & $pgCtl -D $postgresDataDir -m fast -w stop
  if ($LASTEXITCODE -ne 0) { throw "Could not stop PostgreSQL cleanly before uninstall." }
} elseif ($pgStatus -ne 3) {
  throw "PostgreSQL status returned an unexpected exit code before uninstall: $pgStatus"
}

# وضعیت مرحله D: آزمون حذف نصب به Job مستقل منتقل شده است؛ این Job فقط نصب، راه‌اندازی و توقف امن PostgreSQL را آماده می‌کند.
Write-Host "PASS: Windows installer installed and launched Arya; PostgreSQLData was initialized and PostgreSQL stopped cleanly for the independent uninstaller job."
