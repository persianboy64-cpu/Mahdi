// وضعیت: آزمون یکپارچگی کنترل‌های مدرن نسخه ۲؛ تغییر این بخش نیازمند تأیید است.
const fs = require('node:fs');
const assert = require('node:assert/strict');

const htmlPath = process.argv[2];
if (!htmlPath) throw new Error('Pass the path to index.html.');
const html = fs.readFileSync(htmlPath, 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert.ok(scripts.length > 0, 'No inline JavaScript found in index.html.');

const clientCode = scripts.map(match => match[1]).join('\n');
new Function(clientCode);

assert.match(clientCode, /function fetchWithTimeout\s*\(/, 'API requests must use a timeout helper.');
assert.match(clientCode, /fetchWithTimeout\([^;]*15000\)/s, 'Login must have a bounded timeout.');
assert.match(clientCode, /void boot\(\)/, 'Dashboard loading must be detached from login completion.');

const loginStart = clientCode.indexOf('async function login()');
const logoutStart = clientCode.indexOf('function logout()', loginStart);
assert.ok(loginStart >= 0 && logoutStart > loginStart, 'Could not isolate login() for regression checks.');
const loginCode = clientCode.slice(loginStart, logoutStart);
assert.doesNotMatch(loginCode, /await\s+boot\s*\(/, 'Login must not wait for dashboard loading.');

const controlsJsPath = htmlPath.replace('index.html', 'js/modern-controls-v2.js');
const controlsCssPath = htmlPath.replace('index.html', 'css/modern-controls-v2.css');
assert.ok(html.includes('/js/modern-controls-v2.js?v=2.0.0'), 'Modern Controls 2 script must be loaded by the application.');
assert.ok(html.includes('/css/modern-controls-v2.css?v=2.0.0'), 'Modern Controls 2 stylesheet must be loaded by the application.');
assert.doesNotMatch(html, /modern-controls(?:-ext)?\.js\?v=/, 'Superseded controls scripts must not be loaded.');
assert.doesNotMatch(html, /modern-controls\.css\?v=/, 'Superseded controls stylesheet must not be loaded.');
assert.ok(fs.existsSync(controlsJsPath), 'Unified Modern Controls 2 bundle is missing.');
assert.ok(fs.existsSync(controlsCssPath), 'Unified Modern Controls 2 stylesheet is missing.');
const controlsCode = fs.readFileSync(controlsJsPath, 'utf8');
const controlsCss = fs.readFileSync(controlsCssPath, 'utf8');
new Function(controlsCode);
assert.ok(controlsCode.includes('function enhanceText('), 'Modern text input control is missing.');
assert.ok(controlsCode.includes('function enhanceSelect('), 'Modern combo control is missing.');
assert.ok(controlsCode.includes('function enhanceListBox('), 'Modern listbox control is missing.');
assert.ok(controlsCode.includes('registerControl("text"'), 'Central text control registration is missing.');
assert.ok(controlsCode.includes('registerControl("combo"'), 'Central combo control registration is missing.');
assert.ok(controlsCode.includes('registerControl("listbox"'), 'Central listbox control registration is missing.');
assert.ok(controlsCode.includes('registerControl("date"'), 'Central date control registration is missing.');
assert.ok(controlsCode.includes('registerControl("time"'), 'Central time control registration is missing.');
assert.ok(controlsCode.includes('function enhanceTime('), 'Shared time picker implementation is missing.');
assert.ok(controlsCode.includes('function enhanceDate('), 'Shared date adapter is missing.');
assert.ok(controlsCode.includes('input[type=time]'), 'Time inputs are not routed through the shared registry.');
assert.ok(controlsCode.includes('function validNationalCode('), 'Iranian national code validation is missing.');
assert.ok(controlsCode.includes('el.setCustomValidity(e)'), 'Custom validation must block invalid form submissions.');

assert.ok(controlsCode.includes('mode==="mobile"') && controlsCode.includes('mode==="decimal"'), 'Mobile and decimal input modes are missing.');
assert.ok(controlsCode.includes('el.type==="number"?(el.step==="1"?"integer":"decimal")'), 'Integer and decimal modes must be inferred from native number input steps.');

assert.match(html, /name="nationalId"[^>]*data-arya-mode="nationalCode"/, 'Contractor national code field is not connected to the shared validator.');

assert.ok(controlsCode.includes('modules:()=>[...controlModules.keys()]'), 'Shared control registry API is missing.');
assert.ok(controlsCode.includes('window.AryaModernControlsV2'), 'Modern Controls 2 integration layer is missing.');
assert.ok(controlsCode.includes('weightPella') && controlsCode.includes('mapBaseCategory'), 'Database-backed editable combo controls are missing.');
assert.ok(controlsCode.includes('sel.multiple'), 'Modern multi-select behavior is missing.');
assert.ok(controlsCode.includes('e.key==="ArrowDown"'), 'Modern combo keyboard navigation is missing.');
assert.ok(controlsCode.includes('new MutationObserver'), 'Dynamically created controls must also be enhanced.');
assert.ok(controlsCss.includes('arya-modern-field'), 'Modern text input styles are missing.');
assert.ok(controlsCss.includes('arya-modern-combo'), 'Modern combo styles are missing.');
assert.ok(controlsCss.includes('arya-modern-listbox'), 'Modern listbox styles are missing.');
assert.ok(controlsCss.includes('arya-modern-time'), 'Modern time control styles are missing.');
assert.ok(controlsCss.includes('arya-v2-combo-field'), 'Modern Controls 2 combo field styling is missing.');
assert.ok(controlsCss.includes('arya-v2-list-clear'), 'Modern Controls 2 list clear action styling is missing.');
assert.ok(controlsCss.includes('arya-time-panel'), 'Time picker panel styles are missing.');
assert.ok(controlsCss.includes(':root[data-theme="dark"]') && controlsCss.includes('--arya-control-bg'), 'Modern controls must follow Arya dark theme tokens.');
assert.ok(controlsCode.includes('face.disabled=sel.disabled'), 'Combo disabled state must follow the native select.');
assert.ok(controlsCode.includes('data-arya-internal'), 'Internal picker controls must not be enhanced recursively.');
assert.ok(controlsCode.includes(':not([data-arya-internal])'), 'Central registry must exclude internal control widgets.');


const updaterPagePath = htmlPath.replace('index.html', 'update-manager.html');
const desktopDialogPath = htmlPath.replace('index.html', 'desktop-dialog.html');
const updaterPage = fs.readFileSync(updaterPagePath, 'utf8');
const desktopDialog = fs.readFileSync(desktopDialogPath, 'utf8');
for (const page of [updaterPage, desktopDialog]) {
 assert.ok(page.includes('/css/modern-controls-v2.css?v=2.0.0'), 'Windows auxiliary pages must load Modern Controls 2 styles.');
 assert.ok(page.includes('/js/modern-controls-v2.js?v=2.0.0'), 'Windows auxiliary pages must load the unified Modern Controls 2 bundle.');
}
assert.ok(updaterPage.includes('arya-updater-action') && updaterPage.includes('arya-updater-state'), 'Updater WebView2 bridge is missing.');
assert.ok(desktopDialog.includes('arya-dialog-result'), 'Desktop dialog WebView2 bridge is missing.');
const desktopCodePath = htmlPath.replace('IRP.Api/wwwroot/index.html', 'IRP.Desktop/MainWindow.cs');
const desktopCode = fs.readFileSync(desktopCodePath, 'utf8');
assert.ok(desktopCode.includes('WebView2') && desktopCode.includes('arya-desktop-status'), 'Windows shell must use the Modern Controls 2 status surface.');
assert.doesNotMatch(desktopCode, /ToolStrip|StatusStrip|UpdateProgressDialog/, 'Legacy native status controls must be removed.');
const updaterCodePath = htmlPath.replace('IRP.Api/wwwroot/index.html', 'IRP.Updater/UpdateManagerForm.cs');
const updaterCode = fs.readFileSync(updaterCodePath, 'utf8');
assert.ok(updaterCode.includes('WebView2') && updaterCode.includes('update-manager.html'), 'Standalone updater must use the Modern Controls 2 WebView2 surface.');
for (const legacy of ['new Button(', 'new TextBox(', 'new Label(', 'new ProgressBar(']) assert.ok(!updaterCode.includes(legacy), 'Legacy updater control remains: ' + legacy);
const onlineSetupPagePath = htmlPath.replace('index.html', 'online-setup.html');
const onlineSetupPage = fs.readFileSync(onlineSetupPagePath, 'utf8');
assert.ok(onlineSetupPage.includes('/css/modern-controls-v2.css?v=2.0.0') && onlineSetupPage.includes('/js/modern-controls-v2.js?v=2.0.0'), 'Online setup must load Modern Controls 2.');
const onlineSetupScripts = [...onlineSetupPage.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)];
for (const match of onlineSetupScripts) new Function(match[1]);
const onlineSetupCodePath = htmlPath.replace('IRP.Api/wwwroot/index.html', 'IRP.OnlineSetup/Program.cs');
const onlineSetupCode = fs.readFileSync(onlineSetupCodePath, 'utf8');
assert.ok(onlineSetupCode.includes('WebView2') && onlineSetupCode.includes('ExtractUiAssets'), 'Online setup must host the embedded Modern Controls 2 interface.');
for (const legacy of ['new Label(', 'new ProgressBar(', 'new Button(']) assert.ok(!onlineSetupCode.includes(legacy), 'Legacy online setup control remains: ' + legacy);
const onlineSetupProjectPath = htmlPath.replace('IRP.Api/wwwroot/index.html', 'IRP.OnlineSetup/IRP.OnlineSetup.csproj');
const onlineSetupProject = fs.readFileSync(onlineSetupProjectPath, 'utf8');
assert.ok(onlineSetupProject.includes('Microsoft.Web.WebView2') && onlineSetupProject.includes('EmbeddedResource'), 'Online setup must embed the Modern Controls 2 assets.');
const messageCodePath = htmlPath.replace('IRP.Api/wwwroot/index.html', 'IRP.Desktop/FormMessageBox.cs');
const messageCode = fs.readFileSync(messageCodePath, 'utf8');
assert.ok(messageCode.includes('WebDialogForm') && messageCode.includes('WebView2'), 'Desktop message and prompt dialogs must use Modern Controls 2.');
const chartBuilderPath = htmlPath.replace('index.html', 'chart-builder.html');
const chartBuilder = fs.readFileSync(chartBuilderPath, 'utf8');
const chartScripts = [...chartBuilder.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert.ok(chartScripts.length > 0, 'Chart builder must contain its chart engine.');
for (const match of chartScripts) new Function(match[1]);
assert.ok(chartBuilder.includes('arya-chart-data'), 'Chart builder must accept report data from Arya.');
assert.match(clientCode, /function openAryaChartBuilder\s*\(/, 'Arya report-to-chart bridge is missing.');
assert.match(clientCode, /const columns=\[0,1,2,3,7,8,9\]/, 'Monthly contractor report chart mapping is missing.');
assert.ok(chartBuilder.includes("type:'bar'") && chartBuilder.includes("stacked:'ستونی انباشته'"), 'Column chart modes are incomplete.');
for (const chartType of ['hbar','line','area','scatter','pie','donut','radar','gauge']) {
 assert.ok(chartBuilder.includes(chartType+':'), 'Missing chart type: '+chartType);
}
assert.ok(chartBuilder.includes("png.onclick=") && chartBuilder.includes("svg.onclick="), 'PNG and SVG exports must be available.');
assert.ok(chartBuilder.includes("localStorage.setItem('chart'"), 'Chart settings persistence is missing.');
assert.ok(chartBuilder.includes("localStorage.getItem('arya-chart-data')"), 'Report data import is missing.');
assert.ok(chartBuilder.includes("o.rtl") && chartBuilder.includes("o.persian"), 'Persian and RTL chart options are missing.');
assert.ok(chartBuilder.includes("function parse()") && chartBuilder.includes("function draw()"), 'Chart data parsing or rendering is missing.');
assert.ok(html.includes('dir="rtl"') && html.includes('lang="fa"'), 'Arya UI must remain Persian RTL.');
assert.ok(html.includes('function openAryaChartBuilder()'), 'Report chart launch action is missing.');
assert.ok(controlsCode.includes('textTypes') && controlsCode.includes('textarea'), 'Text input and textarea coverage is missing.');
assert.ok(controlsCode.includes('select[multiple]'), 'Multi-select controls are not registered.');


assert.ok(!fs.existsSync(htmlPath.replace('index.html', 'js/modern-controls.js')), 'Legacy controls core must be removed.');
assert.ok(!fs.existsSync(htmlPath.replace('index.html', 'js/modern-controls-ext.js')), 'Legacy controls extension must be removed.');
assert.ok(!fs.existsSync(htmlPath.replace('index.html', 'css/modern-controls.css')), 'Legacy controls stylesheet must be removed.');
console.log('Web client, login, Modern Controls 2 and chart builder checks passed.');
