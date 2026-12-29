// وضعیت نهایی: اعتبارسنجی بارگذاری CSS/JS کنترل‌های مرکزی، DatePicker، کش آفلاین و نحو ESM آزمون مرورگر با node --check؛ هر تغییر بعدی نیازمند تأیید مالک پروژه است.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');

const htmlPath = process.argv[2];
if (!htmlPath) throw new Error('Pass the path to index.html.');
const html = fs.readFileSync(htmlPath, 'utf8');
const aryaControlsSource = fs.readFileSync(path.join(path.dirname(htmlPath), 'arya/arya-controls.js'), 'utf8');
const legacyControlsSource = fs.readFileSync(path.join(path.dirname(htmlPath), 'lib/modern-controls/modern-controls.js'), 'utf8');
const migratedAryaSelects = [...html.matchAll(/<arya-select\b([^>]*)>/gi)];
const migratedAryaComboboxes = [...html.matchAll(/<arya-combobox\b([^>]*)>/gi)];
const remainingNativeSelects = [...html.matchAll(/<select\b([^>]*)>/gi)];
assert.equal(migratedAryaSelects.length, 28, 'All plain application selects must use Arya Select.');
assert.equal(migratedAryaComboboxes.length, 11, 'All managed application lists must use Arya Combobox.');
assert.equal(remainingNativeSelects.length, 0, 'No native select control may remain in application markup.');
assert.doesNotMatch(html, /data-mc-list/, 'Managed list attributes must use the independent Arya API.');
assert.equal((html.match(/<arya-checkbox\b/gi) || []).length, 2, 'Both application checkboxes must use the independent Arya Checkbox control.');
assert.equal((html.match(/<arya-time-picker\b/gi) || []).length, 5, 'All application time inputs must use Arya Time Picker.');
assert.doesNotMatch(html, /<input\b[^>]*type=["']time["']/i, 'Native time inputs must not remain in application markup.');
assert.ok(aryaControlsSource.includes('arya-time-picker') && aryaControlsSource.includes('this._selectInitialValue = control.value'), 'Arya Time Picker must preserve the value and form-reset contract.');
assert.match(html, /<arya-file-upload\b[^>]*id=["']xlsxFile["']/i, 'XLSX import must use Arya File Upload.');
assert.doesNotMatch(html, /<input\b[^>]*type=["']file["']/i, 'Native file inputs must not remain in the application markup.');
assert.ok(aryaControlsSource.includes('get files()') && aryaControlsSource.includes('clear()') && aryaControlsSource.includes('arya-file-upload'), 'Arya File Upload must preserve file access and clear operations.');
assert.ok(aryaControlsSource.includes('configureManagedCombobox') && aryaControlsSource.includes('configureLists(provider)'), 'Arya Combobox must expose independent managed-list actions.');
assert.ok(aryaControlsSource.includes('get selectedIndex()') && aryaControlsSource.includes('_setChoiceOptions(value)') && aryaControlsSource.includes('get selectedOptions()'), 'Arya Select must preserve the native select compatibility API.');
assert.ok(legacyControlsSource.includes('!element.closest?.(".arya-kashi-scope")'), 'Legacy enhancers must skip all Kashi-owned internal controls.');
const appCoreSource = fs.readFileSync(path.join(path.dirname(htmlPath), 'js/arya-app-core.js'), 'utf8');
assert.doesNotMatch(appCoreSource, /ModernControlsDateParser|AryaModernControls|AryaControlsCore/, 'Arya date parsing and theme behavior must not depend on either legacy controls family.');
assert.ok(appCoreSource.includes('window.AryaControlsDateParser=Object.freeze({parse:parseConfiguredCalendarDate})'), 'Arya must expose its own standalone calendar parser.');
assert.ok(legacyControlsSource.includes('!element.matches?.(".date-display")') && legacyControlsSource.includes('!element.hasAttribute?.("data-mc-internal")'), 'Legacy enhancers must skip Arya-owned date inputs and internal popup controls.');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert.ok(scripts.length > 0, 'No script elements found in index.html.');

const readAsset = name => fs.readFileSync(htmlPath.replace('index.html', name), 'utf8');
const moduleManifest = JSON.parse(readAsset('modules/manifest.json'));
const assetVersions = JSON.parse(readAsset('asset-versions.json'));
const moduleManifestUrl = '/modules/manifest.json?v=' + moduleManifest.version;
assert.ok(readAsset('js/arya-module-loader.js').includes(moduleManifestUrl), 'Module loader must fetch the current manifest without stale cache reuse.');
const moduleLoaderCode = readAsset('js/arya-module-loader.js');
new Function(moduleLoaderCode);
assert.ok(moduleLoaderCode.includes('XMLHttpRequest') && moduleLoaderCode.includes('document.write'), 'Central module loader must load shared assets from the manifest.');
const appCoreCode = readAsset('js/arya-app-core.js');
const apiRuntimeCode = readAsset('js/arya-api-runtime.js');
const authSettingsCode = readAsset('js/arya-auth-settings.js');
const usersDashboardCode = readAsset('js/arya-users-dashboard.js');
const loadPlanningCode = readAsset('js/arya-load-planning.js');
const operationsCode = readAsset('js/arya-operations.js');
const referenceReportsImportCode = readAsset('js/arya-reference-reports-import.js');
const pwaRegistrationCode = readAsset('js/arya-pwa-registration.js');
const reportChartBridgeCode = readAsset('js/arya-report-chart-bridge.js');
const listManagerCode = readAsset('js/arya-list-manager.js');
const chartBuilderCode = readAsset('js/arya-chart-builder.js');
const chartBuilderCss = readAsset('css/arya-chart-builder.css');
const desktopDialogCode = readAsset('js/arya-desktop-dialog.js');
const onlineSetupCode = readAsset('js/arya-online-setup.js');
const updateManagerCode = readAsset('js/arya-update-manager.js');
const clientCode = [appCoreCode, apiRuntimeCode, authSettingsCode, loadPlanningCode, usersDashboardCode, operationsCode, referenceReportsImportCode, pwaRegistrationCode, reportChartBridgeCode, listManagerCode].join('\n');
for (const pageModuleCode of [chartBuilderCode, desktopDialogCode, onlineSetupCode, updateManagerCode]) assert.doesNotMatch(pageModuleCode, /\b(?:alert|confirm|prompt)\s*\(/, 'Page modules must use Arya custom dialogs instead of native dialogs.');
for (const moduleCode of [appCoreCode, apiRuntimeCode, authSettingsCode, usersDashboardCode, operationsCode, referenceReportsImportCode, pwaRegistrationCode, reportChartBridgeCode, listManagerCode, chartBuilderCode, desktopDialogCode, onlineSetupCode, updateManagerCode]) new Function(moduleCode);
const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(m => !m[1].includes('src=') && m[2].trim());
assert.equal(inlineScripts.length, 0, 'index.html must not contain inline JavaScript.');
assert.equal((html.match(/<style\b/gi) || []).length, 0, 'index.html must not contain inline styles.');
new Function(clientCode);

assert.match(clientCode, /function fetchWithTimeout\s*\(/, 'API requests must use a timeout helper.');
assert.match(clientCode, /fetchWithTimeout\([^;]*15000\)/s, 'Login must have a bounded timeout.');
assert.match(clientCode, /void boot\(\)/, 'Dashboard loading must be detached from login completion.');

const loginStart = clientCode.indexOf('async function login()');
const logoutStart = clientCode.indexOf('function logout()', loginStart);
assert.ok(loginStart >= 0 && logoutStart > loginStart, 'Could not isolate login() for regression checks.');
const loginCode = clientCode.slice(loginStart, logoutStart);
assert.doesNotMatch(loginCode, /await\s+boot\s*\(/, 'Login must not wait for dashboard loading.');


const portableControlsDir = path.resolve(__dirname, '../controls/portable');
const diagnosticFiles = ['controls-diagnostic.html', 'datepicker-mobile-diagnostic.html', 'timepicker-diagnostic.html', 'all-controls-digit-mode-diagnostic.html'];
const diagnosticHtml = Object.fromEntries(diagnosticFiles.map(name => [name, fs.readFileSync(path.join(portableControlsDir, name), 'utf8')]));
assert.equal(fs.existsSync(path.join(portableControlsDir, 'arya-controls.js')), false, 'Hand-maintained portable controls bundle must be removed.');
for (const name of diagnosticFiles) {
  assert.doesNotMatch(diagnosticHtml[name], /(?:src|href)=["'][^"']*arya-controls\.js["']/i, name + ' must not load a legacy portable bundle.');
  assert.doesNotMatch(diagnosticHtml[name], /modules\.(?:combo|listbox|date|time)=function\s*\(/, name + ' must not embed control module implementations.');
}
assert.match(diagnosticHtml['controls-diagnostic.html'], /src=["']\.\.\/\.\.\/src\/IRP\.Api\/wwwroot\/controls\/core\.js["']/);
assert.match(diagnosticHtml['controls-diagnostic.html'], /src=["']\.\.\/\.\.\/src\/IRP\.Api\/wwwroot\/controls\/standalone\.js["']/);
assert.match(diagnosticHtml['datepicker-mobile-diagnostic.html'], /src=["']\.\.\/\.\.\/src\/IRP\.Api\/wwwroot\/controls\/date\.js(?:\?v=[^"']+)?["']/);
assert.match(diagnosticHtml['datepicker-mobile-diagnostic.html'], /window\.AryaControlModules\.date\(context\)/, 'DatePicker diagnostic must exercise the shared date module.');
assert.doesNotMatch(diagnosticHtml['datepicker-mobile-diagnostic.html'], /createClearButton:\s*\(|attachMessage:\s*host\s*=>/, 'DatePicker diagnostic must reuse shared core helpers.');
assert.match(diagnosticHtml['timepicker-diagnostic.html'], /src=["']\.\.\/\.\.\/src\/IRP\.Api\/wwwroot\/controls\/standalone\.js["']/);
assert.match(diagnosticHtml['all-controls-digit-mode-diagnostic.html'], /src=["']\.\.\/\.\.\/src\/IRP\.Api\/wwwroot\/controls\/textbox\.js["']/);

const controlsJsPath = htmlPath.replace('index.html', 'js/modern-controls-v2.js');
const standaloneTextJsPath = htmlPath.replace('index.html', 'arya/arya-textbox.js');const standaloneTextCssPath = htmlPath.replace('index.html', 'arya/arya-textbox.css');const coreJsPath = htmlPath.replace('index.html', 'controls/core.js');const textJsPath = htmlPath.replace('index.html', 'controls/textbox.js');const comboJsPath=htmlPath.replace('index.html','controls/combo.js');const listJsPath=htmlPath.replace('index.html','controls/listbox.js');const dateJsPath=htmlPath.replace('index.html','controls/date.js');const timeJsPath=htmlPath.replace('index.html','controls/time.js');const buttonJsPath=htmlPath.replace('index.html','controls/button.js');const checkboxJsPath=htmlPath.replace('index.html','controls/checkbox.js');const radioJsPath=htmlPath.replace('index.html','controls/radio.js');const fileJsPath=htmlPath.replace('index.html','controls/file.js');const coreCssPath = htmlPath.replace('index.html', 'controls/controls.css');
const controlsExtendedCssPath = htmlPath.replace('index.html', 'controls/controls-extended.css');const appCssPath = htmlPath.replace('index.html', 'css/arya-app.css');
const controlsCssPath = htmlPath.replace('index.html', 'css/modern-controls-v2.css');
const chartEnginePath = htmlPath.replace('index.html', 'js/arya-chart-engine.js');
const serviceWorkerPath = htmlPath.replace('index.html', 'sw.js');
const apiPath = htmlPath.replace('wwwroot/index.html', 'Program.cs');
const apiModulePaths = ['ApiServiceRegistration.cs', 'ApiMiddlewarePipeline.cs', 'ApplicationDatabaseInitializer.cs', 'ApplicationSeedInitializer.cs', 'LegacyPostgresSchemaUpgrade.cs', 'Modules/ApiEndpointRules.cs', 'Modules/AryaApiModules.cs', 'Modules/PublicEndpoints.cs', 'Modules/DiagnosticsEndpoints.cs', 'Modules/DiagnosticIngest.cs', 'Modules/IrpDiagnostics.cs', 'Modules/IdentitySettingsEndpoints.cs', 'Modules/ContractorDeviceRateEndpoints.cs', 'Modules/OperationsEndpoints.cs', 'Modules/FuelEndpoints.cs', 'Modules/FinanceEndpoints.cs', 'Modules/ReportsEndpoints.cs', 'Modules/ReferenceDataEndpoints.cs', 'Modules/LoadPlanningEndpoints.cs', 'Modules/JalaliMonthRange.cs', 'Migrations/20261225210000_AddLoadPlanningAndFleetMetrics.cs', 'Migrations/IrpDbModelSnapshot.cs', 'Modules/ImportExportEndpoints.cs'];
const apiModuleCode = apiModulePaths.map(path => fs.readFileSync(htmlPath.replace('wwwroot/index.html', path), 'utf8')).join('\n');
const apiCode = fs.readFileSync(apiPath, 'utf8') + '\n' + apiModuleCode;
assert.ok(html.includes('/js/arya-module-loader.js'), 'The application must load the central module loader.');
assert.ok(html.includes('/js/arya-users-dashboard.js?v=' + assetVersions.assets['/js/arya-users-dashboard.js']), 'The shared custom dialog theme bridge must be loaded using the central asset version.');
assert.ok(html.includes('/js/arya-list-manager.js?v=1.0.2') && listManagerCode.includes('async edit(key,item,sourceElement)') && listManagerCode.includes('async remove(key,item,sourceElement)'), 'List manager must forward the invoking control to custom dialogs.');
assert.doesNotMatch(html, /modern-controls-v2\.(?:js|css)\?v=/, 'The application must not hardcode Modern Controls 2 asset versions.');
assert.ok(moduleManifest.modules.modernControls.script.includes('v=2.3.14'), 'The central manifest must define the current Modern Controls 2 script version.');
assert.ok(html.includes('/js/arya-list-manager.js?v=1.0.2'), 'List manager must be loaded as an independent module after Modern Controls 2.');
assert.ok(moduleManifest.modules.modernControls.stylesheet.includes('v=2.3.11'), 'The central manifest must define the current Modern Controls 2 stylesheet version.');
const standaloneControlsJs = readAsset('lib/modern-controls/modern-controls.js');
const standaloneControlsCss = readAsset('lib/modern-controls/modern-controls.css');
const controlsCompat = readAsset('js/arya-modern-controls-compat.js');
const controlsTheme = readAsset('css/arya-modern-controls-theme.css');
assert.ok(standaloneControlsJs.includes('window.ModernControls=') && standaloneControlsJs.includes('version:"2.3.14"') && standaloneControlsCss.includes('.mc-modern-combo') && standaloneControlsCss.includes('button.mc-modern-button:disabled{opacity:.5!important;cursor:not-allowed!important}'), 'The application must use the standalone ModernControls library bundle and its disabled-button state.');
assert.ok(controlsCompat.includes('window.AryaModernControls=Controls') && controlsCompat.includes('window.AryaControlsCore') && controlsCompat.includes('bridgeLocalTheme') && controlsCompat.includes('new MutationObserver'), 'Arya compatibility APIs and local theme tokens must delegate to the standalone library.');
assert.ok(moduleManifest.modules.modernControls.compatScript.includes('v=1.0.1'), 'The compatibility adapter asset must be versioned.');
assert.ok(controlsTheme.includes(':root,:root[data-theme],body') && controlsTheme.includes('--mc-control-bg:var(--arya-control-bg'), 'The standalone controls must inherit Arya theme tokens in light, dark and contrast modes.');
assert.ok(moduleManifest.modules.modernControls.themeStylesheet.includes('v=1.0.1'), 'The theme bridge asset must be versioned.');
assert.ok(moduleManifest.precache.includes(moduleManifest.modules.modernControls.script) && moduleManifest.precache.includes(moduleManifest.modules.modernControls.stylesheet) && moduleManifest.precache.includes(moduleManifest.modules.modernControls.compatScript) && moduleManifest.precache.includes(moduleManifest.modules.modernControls.themeStylesheet), 'Standalone library assets must be precached for offline use.');

assert.ok(moduleManifest.modules.modernControls.extendedStylesheet.includes('controls-extended.css?v=1.0.1'), 'The central manifest must load the extended stylesheet containing the DatePicker and additional control skins.');
assert.ok(moduleManifest.modules.modernControls.coreStylesheet.includes('v=1.0.9'), 'The shared control token stylesheet must use the refreshed version.');
assert.ok(moduleManifest.modules.modernControls.dateScript.includes('v=1.0.7'), 'The central manifest must define the current DatePicker script version.');
assert.equal(moduleManifest.version,'1.0.52','Module manifest cache version must be bumped with the DatePicker rebuild.');
assert.equal(assetVersions.shellCacheVersion,130,'Service-worker shell cache must be bumped with the DatePicker rebuild.');
assert.equal(assetVersions.assets['/js/arya-module-loader.js'],'1.0.28','Module loader asset version must match index and service worker.');
const aryaControls = moduleManifest.modules.aryaControls;
assert.ok(aryaControls && aryaControls.version === '1.0.0' && aryaControls.script === '/arya/arya-controls.js' && aryaControls.stylesheet === '/vendor/kashi/kashi.nofont.css', 'The independent Arya custom-controls package must be registered outside Modern Controls.');
assert.equal(moduleManifest.modules.modernControls.kashi, undefined, 'Modern Controls 2 must not own or load the independent Arya custom-controls package.');
assert.ok(moduleManifest.modules.aryaTextBox?.enabled && moduleManifest.modules.aryaTextBox.script === '/arya/arya-textbox.js?v=1.0.0' && moduleManifest.modules.aryaTextBox.stylesheet === '/arya/arya-textbox.css?v=1.0.0', 'The standalone TextBox must be registered independently in the module manifest.');
assert.ok(moduleManifest.precache.includes(moduleManifest.modules.aryaTextBox.script) && moduleManifest.precache.includes(moduleManifest.modules.aryaTextBox.stylesheet), 'Standalone TextBox assets must be precached for offline use.');
assert.ok(moduleLoaderCode.includes('var textBox = modules.aryaTextBox') && moduleLoaderCode.includes('if (textBox && textBox.enabled !== false)'), 'The central loader must load TextBox independently of Modern Controls.');
assert.doesNotMatch(moduleLoaderCode, /legacy\.textScript/, 'The application loader must not load the legacy TextBox enhancer.');
if (aryaControls.enabled) {
  assert.ok(moduleManifest.precache.includes(aryaControls.script) && moduleManifest.precache.includes(aryaControls.stylesheet) && moduleManifest.precache.includes(aryaControls.themeStylesheet), 'Independent Arya controls entry, theme and stylesheet must be precached.');
  assert.ok(moduleManifest.precache.some(asset => asset.startsWith('/vendor/kashi/elements/') && asset.endsWith('.js')), 'All lazy-loaded custom-controls engine chunks must be precached.');
}
assert.ok([moduleManifest.modules.modernControls.coreScript,moduleManifest.modules.modernControls.comboScript,moduleManifest.modules.modernControls.listScript,moduleManifest.modules.modernControls.dateScript,moduleManifest.modules.modernControls.timeScript,moduleManifest.modules.modernControls.buttonScript,moduleManifest.modules.modernControls.checkboxScript,moduleManifest.modules.modernControls.radioScript,moduleManifest.modules.modernControls.fileScript,moduleManifest.modules.modernControls.coreStylesheet,moduleManifest.modules.modernControls.extendedStylesheet,moduleManifest.modules.modernControls.script,moduleManifest.modules.modernControls.stylesheet].every(x=>moduleManifest.precache.includes(x)), 'Manifest precaches all shared controls assets.');

assert.ok(!html.includes('id="scaleCodeSlicer" data-mc-list="devices"'), 'Scale slicer must not be a managed CRUD list.');
assert.ok(listManagerCode.includes("key.startsWith('base-categories')||key==='fuel-types'"), 'Remove must cover both base category aliases.');
assert.ok(html.includes('/js/arya-module-loader.js'), 'Modern Controls 2 must be loaded through the shared module loader.');
const pageModules = [
  { page: 'chart-builder.html', js: 'js/arya-chart-builder.js?v=1.0.0', css: 'css/arya-chart-builder.css?v=1.0.1' },
  { page: 'desktop-dialog.html', js: 'js/arya-desktop-dialog.js?v=1.0.0', css: 'css/arya-desktop-dialog.css?v=1.0.0' },
  { page: 'online-setup.html', js: 'js/arya-online-setup.js?v=1.0.0', css: 'css/arya-online-setup.css?v=1.0.0' },
  { page: 'update-manager.html', js: 'js/arya-update-manager.js?v=1.0.0', css: 'css/arya-update-manager.css?v=1.0.0' }
];
for (const item of pageModules) {
  const pageCode = readAsset(item.page);
  assert.ok(pageCode.includes('/js/arya-module-loader.js'), item.page + ' must load the central module loader.');
  assert.ok(pageCode.includes('/' + item.js) && pageCode.includes('/' + item.css), item.page + ' must load its independent page modules.');
  assert.doesNotMatch(pageCode, /modern-controls-v2\.(?:js|css)\?v=/, item.page + ' must not hardcode control versions.');
  assert.equal([...pageCode.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(m => !m[1].includes('src=') && m[2].trim()).length, 0, item.page + ' must not contain inline JavaScript.');
  assert.equal((pageCode.match(/<style\b/gi) || []).length, 0, item.page + ' must not contain inline styles.');
}
const standaloneTextCode = fs.readFileSync(standaloneTextJsPath, 'utf8');const standaloneTextCss = fs.readFileSync(standaloneTextCssPath, 'utf8');
new Function(standaloneTextCode);
assert.ok(standaloneTextCode.includes('window.AryaTextBox') && standaloneTextCode.includes('customElements.define("arya-textbox"'), 'Standalone Base TextBox must expose its independent API and custom element.');
assert.doesNotMatch(standaloneTextCode, /window\.(?:ModernControls|ModernControlsCore|AryaControlsCore)/, 'Standalone Base TextBox must not depend on Modern Controls globals.');
assert.ok(standaloneTextCss.includes('.arya-modern-field{') && standaloneTextCss.includes('--arya-control-bg:'), 'Standalone TextBox must ship its own base styling and theme tokens.');
const controlsCode = fs.readFileSync(controlsJsPath, 'utf8');
const coreCode = fs.readFileSync(coreJsPath, 'utf8');const textCode = fs.readFileSync(textJsPath, 'utf8');const comboCode=fs.readFileSync(comboJsPath,'utf8');const listCode=fs.readFileSync(listJsPath,'utf8');const dateCode=fs.readFileSync(dateJsPath,'utf8');const timeCode=fs.readFileSync(timeJsPath,'utf8');const buttonCode=fs.readFileSync(buttonJsPath,'utf8');const checkboxCode=fs.readFileSync(checkboxJsPath,'utf8');const radioCode=fs.readFileSync(radioJsPath,'utf8');const fileCode=fs.readFileSync(fileJsPath,'utf8');const coreCss = fs.readFileSync(coreCssPath, 'utf8');const appCss = fs.readFileSync(appCssPath, 'utf8');new Function(coreCode);new Function(textCode);for(const code of [buttonCode,checkboxCode,radioCode,fileCode])new Function(code);for(const code of [comboCode,listCode,dateCode,timeCode,buttonCode,checkboxCode,radioCode,fileCode])new Function(code);
const controlsCss = fs.readFileSync(controlsCssPath, 'utf8');
const controlsExtendedCss = fs.readFileSync(controlsExtendedCssPath, 'utf8');
assert.doesNotMatch(coreCss + controlsCss + controlsExtendedCss, /--arya-v2-/, 'Control styles must use only the --arya-control-* token family.');
assert.doesNotMatch(coreCss + controlsCss + controlsExtendedCss, /(?:background(?:-color)?|color)\\s*:\\s*#[0-9a-f]{3,8}\\b/i, 'Dropdown surfaces must not hardcode surface or text colors.');
assert.ok(controlsCss.includes('var(--arya-control-bg)') && controlsCss.includes('var(--arya-control-ink)'), 'Dropdown surfaces must use shared control background and ink tokens.');
assert.ok(controlsExtendedCss.includes('.arya-control-entry{') && controlsExtendedCss.includes('background:var(--arya-control-bg)!important;color:var(--arya-control-ink)!important;'), 'Standalone ListBox search entry must use the shared control surface and text tokens.');
assert.match(controlsExtendedCss, /\.arya-date-host\{/ , 'DatePicker host styling must be present in the extended stylesheet.');
assert.match(controlsExtendedCss, /\.arya-date-popup\{/ , 'DatePicker popup styling must be present in the extended stylesheet.');
assert.ok(coreCss.includes('prefers-color-scheme:dark') && coreCss.includes('prefers-contrast:more'), 'Shared tokens must support OS dark and high-contrast preferences.');
assert.ok(coreCss.includes(':root[data-theme]{--arya-control-border:var(--arya-control-ink);--arya-control-muted:var(--arya-control-ink)}'), 'High-contrast preference must override light and dark theme token specificity.');
assert.ok(coreCode.includes('function syncControlTheme(') && coreCode.includes('function refreshControlThemeSurfaces('), 'Body-appended popups must inherit the originating control theme.');
assert.ok(appCoreCode.includes('syncControlTheme?.(input,datePopup)'), 'The app date calendar must inherit tokens from its input ancestor.');
assert.ok(usersDashboardCode.includes('const requested=options.sourceElement') && usersDashboardCode.includes('dialog.style.setProperty(token,value)') && usersDashboardCode.includes('syncControlTheme?.(source,dialog)'), 'Custom dialogs must inherit tokens from the invoking control ancestor.');
assert.ok(listCode.includes('arya:list-provider-ready') && listCode.includes('arya-listbox-loading'), 'Provider ListBox must load on initialization and expose loading state.');
assert.ok(controlsCode.includes('arya:list-provider-ready'), 'Central registry must refresh managed ListBoxes when their provider is configured.');

assert.ok(coreCode.includes('function createClearButton(')&&coreCode.includes('function attachMessage(')&&textCode.includes('function init(el,options={})')&&textCode.includes('api.textbox=Object.freeze')&&textCode.includes('get(el){return instances.get(el)?.get()')&&textCode.includes('set(el,value)')&&textCode.includes('destroy(el){instances.get(el)?.destroy()}')&&!controlsCode.includes('function enhanceText(')&&controlsCode.includes('Core.createClearButton')&&coreCss.includes('--arya-control-ink:'),'TextBox public compatibility API is missing.');
new Function(coreCode);new Function(textCode);
assert.doesNotMatch(controlsCss,/\.toolbar\.arya-operation-filter/);
/* وضعیت: کنترل‌های F1 تا F3 در اعتبارسنجی وب؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
assert.equal((html.match(/class="toolbar arya-operation-filter"/g) || []).length, 2, 'Weight and hours filter toolbars must be single-row on desktop.');
assert.match(html, /class="field finance-category-field"/, 'Finance category field must use the widened layout.');
/* وضعیت: بخش درباره برنامه و منبع نسخه در آزمون اعتبارسنجی وب، API و PWA پوشش داده می‌شوند. */
assert.ok(html.includes("openSettingsDetail('about')"), 'Settings must expose the About application section.');
assert.ok(html.includes('id="settingsDetailAbout"'), 'About application details panel must exist.');
assert.ok(html.includes('id="aboutInstalledVersion"'), 'About section must display the installed version.');
assert.ok(clientCode.includes("fetch('/app-info'"), 'Web and PWA must retrieve their actual server version.');
assert.ok(apiCode.includes('app.MapGet("/app-info"'), 'API must expose read-only application version metadata.');
assert.match(clientCode, /GET_APP_VERSION/, 'PWA must request the active installed shell version.');
assert.ok(clientCode.includes("function formatJalaliYear(year){return new Intl.NumberFormat('fa-IR-u-nu-arabext',{useGrouping:false}).format(year)}"), 'Jalali year formatter must disable thousands grouping.');
assert.match(comboCode, /input\.title=measureContext\.measureText\(label\)\.width/, 'ComboBox must expose overflowing selected text through title.');
assert.match(appCss, /\.toolbar\.arya-operation-filter\{[^}]*flex-wrap:nowrap/, 'Operation filter toolbars must stay on one row above the narrow breakpoint.');
assert.match(appCss, /\.toolbar\.arya-operation-filter>\.arya-modern-field:has\(#recordSearch\),\.toolbar\.arya-operation-filter>\.arya-modern-field:has\(#hourSearch\)\{display:flex!important;flex:1 1 0!important;width:auto!important;min-width:280px!important;max-width:none!important/, 'Operation filter search field must take the remaining desktop toolbar width.');
assert.ok(appCss.includes('min-width:280px!important') && coreCss.includes('font-size:12px!important;font-weight:400!important;line-height:18px!important') && controlsCss.includes('min-width:0!important'), 'Search fields must preserve desktop placeholder space and reset safely on mobile.');
assert.match(appCss, /\.toolbar\.arya-operation-filter\{[^}]*width:100%;box-sizing:border-box/, 'Operation filter toolbar must occupy the full available row width.');
assert.match(appCss, /\.toolbar\.arya-operation-filter>\.date-control\{[^}]*min-width:130px/, 'Operation filter date fields must retain a 130px minimum width.');
assert.match(appCss, /@media\(max-width:850px\)\{[\s\S]*?\.toolbar\.arya-operation-filter\{flex-wrap:wrap\}/, 'Operation filter toolbars may wrap on narrow screens.');
assert.match(appCss, /\.toolbar\.arya-operation-filter>button\{[^}]*white-space:nowrap/, 'Operation filter apply button must stay on one line.');
assert.match(appCss, /\.toolbar\.arya-operation-filter>\.date-control \.date-display\{[^}]*padding-inline:3px!important/, 'Operation filter Jalali date text must have unclipped horizontal space.');
assert.match(controlsCss, /#page-records \.panel>\.toolbar:has\(#historySearch\)\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/, 'History filters must use a four-column final row at desktop widths.');
assert.match(controlsCss, /#page-records \.panel>\.toolbar:has\(#historySearch\)>\.arya-modern-field:has\(#historySearch\)\{grid-column:1\/-1/, 'History search must occupy the full first row.');
assert.match(controlsCss, /\.arya-modern-combo:has\(#historyType\).*\.arya-modern-combo:has\(#historyAction\)\{grid-column:1\/-1/, 'History type and action combos must each occupy a full row.');
assert.match(controlsCss, /#page-records \.panel>\.toolbar:has\(#historySearch\)>\.date-control\{grid-column:span 1/, 'History date fields must share the final filter row.');
assert.match(controlsCss, /#page-records \.panel>\.toolbar:has\(#historySearch\)>button\{grid-column:span 1/, 'History apply and clear buttons must share the final filter row.');
assert.match(controlsCss, /@media\(max-width:600px\)\{#page-records \.panel>\.toolbar:has\(#historySearch\)\{grid-template-columns:minmax\(0,1fr\)\}\}/, 'History filters must stack without horizontal overflow on narrow screens.');
assert.match(controlsCss, /#page-fuel #fuelTypeForm>\.arya-modern-field:has\(input\[name="name"\]\)\{display:flex;box-sizing:border-box;width:100%;min-width:0;max-width:100%;flex:none\}/, 'New fuel type name field must fill its container.');
assert.match(controlsCss, /\.finance-category-field\{grid-column:span 2/, 'Finance category field must be widened.');

const chartEngineCode = fs.readFileSync(chartEnginePath, 'utf8');
assert.equal((coreCss.match(/(^|\n)\.arya-modern-field\{/g) || []).length, 1, 'ModernTextBox must have exactly one base host layout.');
assert.match(coreCss, /\.arya-modern-field\{[^}]*display:flex/, 'ModernTextBox host must use flex layout.');
assert.match(coreCss, /\.arya-modern-field input:not\(\[type=checkbox\]\):not\(\[type=radio\]\)\{[^}]*flex:1 1 0!important[^}]*min-width:0!important/, 'ModernTextBox input must flex and shrink safely.');
assert.match(coreCss, /\.arya-clear\{[^}]*position:static[^}]*flex:0 0 30px/, 'Shared clear button must use one static base flex layout.');
assert.match(controlsCss, /\.arya-clear\[data-arya-clear-placement="overlay-left"\]\{position:absolute/, 'Only the explicit date placement may overlay its control.');
assert.doesNotMatch(chartEngineCode, /\.arya-modern-field \.arya-clear|\.arya-modern-field input|\.arya-combo-input\{/, 'Chart engine must not style Modern Controls internals.');
const serviceWorkerCode = fs.readFileSync(serviceWorkerPath, 'utf8');
assert.ok(html.includes('/js/arya-app-core.js?v=' + assetVersions.assets['/js/arya-app-core.js']) && serviceWorkerCode.includes('/js/arya-app-core.js?v=' + assetVersions.assets['/js/arya-app-core.js']), 'The app core asset version loaded by index.html must match the central asset manifest and service worker cache.');
assert.ok(moduleManifest.modules.modernControls.comboScript.includes('v=1.0.6') && moduleManifest.modules.modernControls.listScript.includes('v=1.0.5'), 'Updated Combo and ListBox modules must use refreshed asset versions.');
new Function(chartEngineCode);
assert.ok(fs.readFileSync(htmlPath.replace('index.html', 'chart-builder.html'), 'utf8').includes('/js/arya-chart-engine.js?v=1.4.2'), 'Shared chart engine must be loaded by the chart builder.');
assert.ok(chartEngineCode.includes('window.AryaChartEngine') && chartEngineCode.includes("type=='gauge'"), 'Shared chart engine must expose the reference chart types.');
assert.match(chartEngineCode,/window\.AryaChartEngine=\{version:'1\.4\.2'/, 'Shared chart engine version must match the refreshed asset.');
assert.ok(chartEngineCode.includes('--arya-control-bg') && chartEngineCode.includes('--arya-control-ink') && chartEngineCode.includes('arya-chart-tooltip') && chartEngineCode.includes('syncChartControlTheme'), 'Chart surfaces, tooltip and settings dialog must use shared control tokens.');
assert.doesNotMatch(chartEngineCode,/style="fill:#fff"/, 'Chart labels must inherit the current theme text token rather than a hardcoded white.');
assert.ok(chartEngineCode.includes('data-gauge-gradient-segment') && chartEngineCode.includes('gaugeGradientColor') && chartEngineCode.includes('segments=120'), 'Gauge must use one continuous angle-mapped green-to-red gradient.');
assert.ok(chartEngineCode.includes("const systemScheme=window.matchMedia?.('(prefers-color-scheme: dark)')") && chartEngineCode.includes("attributeFilter:['data-theme','data-skin']"), 'Charts must refresh on live theme, skin and OS color-scheme changes.');
assert.ok(chartEngineCode.includes("gradient:true") && chartEngineCode.includes("check('gradient'"), 'Shared chart engine must expose gradient settings for every chart.');
assert.ok(serviceWorkerCode.includes("const CACHE_NAME = 'arya-shell-v" + assetVersions.shellCacheVersion + "';"), 'PWA shell cache name must match the central asset manifest.');
assert.ok(serviceWorkerCode.includes('await cache.addAll(moduleAssets)'), 'PWA activation must not succeed unless all manifest-controlled assets are cached.');
assert.ok(serviceWorkerCode.includes("url.pathname === '/modules/manifest.json'") && serviceWorkerCode.includes("fetch(request, { cache: 'no-store' })"), 'PWA must refresh the shared module manifest on each online load and retain an offline fallback.');
for (const [asset, version] of Object.entries(assetVersions.assets)) assert.ok(serviceWorkerCode.includes(asset + '?v=' + version), `PWA shell must cache centrally versioned asset ${asset}.`);
assert.ok(serviceWorkerCode.includes("'/modules/manifest.json'"), 'PWA shell must include the shared module manifest route.');
new Function(loadPlanningCode);

assert.ok(html.includes('id="monthlyLoadTargetsPanel"') && html.includes('id="loadTargetRows"'), 'Monthly load targets settings UI is missing.');
assert.ok(html.includes('id="planRing"') && html.includes('id="growthRing"') && html.includes('id="fleetRing"'), 'Monthly plan, growth and fleet rings are missing.');
assert.ok(readAsset('css/arya-app-overrides.css').includes('grid-template-columns:repeat(3,minmax(0,1fr))'), 'Monthly KPI rings must share one three-column row.');
assert.ok(html.includes('id="weightCargoType"') && html.includes('/js/arya-load-planning.js?v=1.0.6'), 'Weight entry must use the canonical load type list.');
assert.ok(clientCode.includes('renderMonthlyKpis(k)') && clientCode.includes('fleetBaseCategoryNote'), 'Monthly KPI dashboard binding is missing.');
assert.ok(apiCode.includes('monthly-load-targets') && apiCode.includes('RequireAuthorization("ManagerOrAdmin")'), 'Monthly targets API authorization is missing.');
assert.ok(apiCode.includes('PersianCalendar') && apiCode.includes('fleetProductivityPercent') && apiCode.includes('tonnageGrowthPercent') && apiCode.includes('Distinct().CountAsync()'), 'Server-side Jalali fleet KPI aggregation is missing.');
assert.ok(apiCode.includes('CK_monthly_load_targets_jalali_month') && apiCode.includes('CK_monthly_load_targets_target_tons'), 'Monthly target database constraints are missing.');
assert.ok(apiCode.includes('LoadTypes') && apiCode.includes('canonicalLoadType'), 'Canonical load type registry enforcement is missing.');
new Function(controlsCode);
assert.doesNotMatch(controlsCode, /function enhanceCombo\\(host\\)|function enhanceListBox\\(host\\)/, 'The legacy second controls enhancer must be removed; only the compatibility bridge may remain.');
assert.ok(comboCode.includes('showPopover') && comboCode.includes('positionPopup'), 'Combo module must own popup positioning and visibility.');
assert.ok(comboCode.includes('data-arya-internal') && listCode.includes('data-arya-internal'), 'Internal Combo and ListBox inputs must not be enhanced again as TextBoxes.');
assert.ok(comboCode.includes('arya-v2-combo') && listCode.includes('arya-v2-combo-field') && listCode.includes('aryaV2List'), 'Control styling hooks must be applied by the independent modules.');
const repoRoot = path.resolve(htmlPath, '../../../../../');
const portableControlsRoot = path.join(repoRoot, 'IRP-V1/controls/portable');
const portableStyleScriptFiles = [];
function scanPortableStyleScriptFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) scanPortableStyleScriptFiles(file);
    else if (/\.(?:css|js)$/i.test(entry.name)) {
      portableStyleScriptFiles.push(path.relative(repoRoot, file).replaceAll('\\', '/'));
    }
  }
}
if (fs.existsSync(portableControlsRoot)) scanPortableStyleScriptFiles(portableControlsRoot);
assert.deepEqual(portableStyleScriptFiles, [],
  'Portable controls must not contain hand-maintained CSS or JavaScript files.');

const diagnosticPages = [
  'all-controls-digit-mode-diagnostic.html',
  'controls-diagnostic.html',
  'datepicker-mobile-diagnostic.html',
  'timepicker-diagnostic.html'
];
for (const name of diagnosticPages) {
  const diagnostic = fs.readFileSync(path.join(portableControlsDir, name), 'utf8');
  assert.ok(diagnostic.includes('../../src/IRP.Api/wwwroot/controls/controls.css') &&
    diagnostic.includes('../../src/IRP.Api/wwwroot/controls/controls-extended.css'),
    name + ' must load both shared source stylesheets.');
  assert.doesNotMatch(diagnostic, /arya-controls\.css/,
    name + ' must not reference the removed portable stylesheet.');
}
const controlsDiagnostic = fs.readFileSync(path.join(portableControlsDir, 'controls-diagnostic.html'), 'utf8');
const controlsDiagnosticStyles = [...controlsDiagnostic.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)]
  .map(match => match[1]).join('\n');
assert.doesNotMatch(controlsDiagnosticStyles, /\.arya-modern-(?:field|combo|listbox|time)\b/,
  'Controls diagnostic must not embed copied shared-control styles.');
const mobileDiagnostic = fs.readFileSync(path.join(portableControlsDir, 'datepicker-mobile-diagnostic.html'), 'utf8');
const mobileDiagnosticStyles = [...mobileDiagnostic.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)]
  .map(match => match[1]).join('\n');
assert.doesNotMatch(mobileDiagnosticStyles, /\.arya-(?:date-host|date-popup|clear|field-message)\b/,
  'Mobile DatePicker diagnostic must use shared DatePicker and field styles.');

const forbiddenLegacyFieldFiles = [];
const legacyFieldPattern = new RegExp(['Work', 'Group'].join('') + '|' + ['work', 'group'].join('') + '|گروه کاری|کارگروه', 'i');
function scanLegacyFieldRemoval(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (['.git','node_modules','bin','obj','.vs','.idea','artifacts','package'].includes(entry.name)) continue;
      scanLegacyFieldRemoval(path.join(dir, entry.name));
    } else if (/\\.(?:cs|js|mjs|ps1|md|html|json|css|sql|yml|yaml|txt|xml)$/i.test(entry.name)) {
      const file = path.join(dir, entry.name);
      const relative = path.relative(repoRoot, file).replaceAll('\\\\','/');
      const source = fs.readFileSync(file, 'utf8');
      if (legacyFieldPattern.test(source) && !relative.startsWith('IRP-V1/src/IRP.Api/Migrations/')) forbiddenLegacyFieldFiles.push(relative);
    }
  }
}
scanLegacyFieldRemoval(repoRoot);
assert.deepEqual(forbiddenLegacyFieldFiles, [], 'Legacy field references may remain only in migration files.');


assert.ok(buttonCode.includes('modules.button=function(context)'), 'Independent Button module is missing.');
assert.ok(buttonCode.includes('if(!el.hasAttribute("data-arya-register"))return;'), 'Button module must be explicit opt-in.');
assert.ok(buttonCode.includes('if(el.classList.length>0){el.setAttribute(mark,"button-preserved");return;}'), 'Buttons with existing app classes must be preserved without modern styling.'); 
assert.equal(moduleManifest.modules.modernControls.buttonScript, '/controls/button.js?v=1.0.3', 'Button module cache version must be refreshed.');
assert.ok(moduleManifest.precache.includes('/controls/button.js?v=1.0.3'), 'Updated Button module must be precached.');
const controlsGallery = fs.readFileSync(htmlPath.replace('src/IRP.Api/wwwroot/index.html', 'e2e/controls-gallery.html'), 'utf8');
for (const asset of ['controls.css','controls-extended.css','modern-controls-v2.css?v=2.0.15','controls/core.js','controls/textbox.js','controls/combo.js','controls/listbox.js','controls/date.js','controls/time.js','controls/button.js','controls/checkbox.js','controls/radio.js','controls/file.js','js/modern-controls-v2.js?v=2.0.16']) assert.ok(controlsGallery.includes(asset), 'Standalone control gallery must load ' + asset + '.');
assert.ok(controlsGallery.includes('data-theme-choice="dark"') && controlsGallery.includes('data-theme-choice="contrast"') && controlsGallery.includes('data-theme-choice="system"') && controlsGallery.includes('"--arya-control-bg":"#fdf4ff"'), 'Standalone control gallery must exercise theme modes and ancestor-only token overrides.');
assert.ok(controlsGallery.includes('configureLists') && controlsGallery.includes('data-arya-listbox') && controlsGallery.includes('arya-custom-dialog'), 'Standalone control gallery must exercise provider-backed lists and custom dialogs.');
assert.ok(controlsGallery.includes('window.AryaModernControls.configureLists'), 'Control gallery must exercise the production Modern Controls 2 registry.');
assert.ok(checkboxCode.includes('modules.checkbox=function(context)'), 'Independent Checkbox module is missing.');
assert.ok(radioCode.includes('modules.radio=function(context)'), 'Independent Radio module is missing.');
assert.ok(fileCode.includes('modules.file=function(context)'), 'Independent File module is missing.');
assert.ok(controlsCode.includes('registerControl("button"') && controlsCode.includes('modules.button(controlContext)'), 'Modern button registry binding is missing.');
assert.ok(controlsCode.includes('registerControl("checkbox"') && controlsCode.includes('modules.checkbox(controlContext)'), 'Modern checkbox registry binding is missing.');
assert.ok(controlsCode.includes('registerControl("radio"') && controlsCode.includes('modules.radio(controlContext)'), 'Modern radio registry binding is missing.');
assert.ok(controlsCode.includes('registerControl("file"') && controlsCode.includes('modules.file(controlContext)'), 'Modern file registry binding is missing.');
assert.ok(readAsset('js/modern-controls-v2.js').includes("registerControl(\"button\",'button:not") && readAsset('controls/button.js').includes('if(!el.hasAttribute("data-arya-register"))return;'), 'Legacy buttons must be preserved while only explicitly registered app buttons receive modern styling.');
assert.ok(controlsCss.includes('arya-modern-button') && controlsCss.includes('arya-modern-choice') && controlsCss.includes('arya-modern-file'), 'Remaining modern control styles are missing.');
assert.ok(controlsCss.includes(':where(button.arya-modern-button)') && controlsCss.includes('var(--arya-control-bg)') && controlsCss.includes('var(--arya-control-ink)'), 'Registered buttons must use zero-specificity shared-token styles.');
assert.ok(controlsCss.includes('appearance:none;-webkit-appearance:none') && controlsCss.includes(':where(button.arya-modern-button:disabled)'), 'Registered buttons must suppress native appearance and style disabled state.');
assert.ok(readAsset('css/arya-app.css').includes('button:not(.arya-modern-button){cursor:pointer}'), 'Global app cursor rule must not override registered button disabled cursors.');
assert.ok(coreCss.includes(':root[data-theme="contrast"]'), 'Explicit contrast theme tokens must exist for registered controls.');
assert.ok(comboCode.includes('const canClear=()=>Array.from(sel.options).some(option=>option.value==="")') && comboCode.includes('!canClear()'), 'Combo clear button must be hidden when no empty-value option exists.');
assert.ok(coreCode.includes('function attachMessage(') && textCode.includes('message.textContent=error') && coreCss.includes('.arya-field-message'), 'Inline validation messages are missing from modern controls.');
assert.doesNotMatch(clientCode, /(?<![\w$.])(?:alert|confirm|prompt)\s*\(/, 'Native browser dialogs must not be used by the application.');

assert.ok(textCode.includes('data-arya-add') && textCode.includes('arya:add'), 'ModernTextBox ShowAdd action is missing.');
assert.ok(textCode.includes('function init(el,options={})'), 'Modern text input control is missing.');
assert.ok(textCode.includes('const TYPES=Object.freeze({') && ['text','multiline','integer','decimal','money','mobile','tel','nationalcode','postalcode','email','url','password','search','date','time','combo','listsearch','gridcell'].every(type=>textCode.includes(type+':make(')), 'Central TextBox type registry is incomplete.');
assert.ok(textCode.includes('get required()') && textCode.includes('get disabled()') && textCode.includes('get readOnly()') && textCode.includes('update(props={})') && textCode.includes('runHook(name,event)'), 'TextBox runtime instance contract is incomplete.');
const plainInputTags=[...html.matchAll(/<input\b[^>]*>/gi)].map(match=>match[0]).filter(tag=>!/(?:type=["'](?:checkbox|radio|file|hidden|submit|button|range|color|time|date)["']|class=["'][^"']*date-display)/i.test(tag));assert.ok(plainInputTags.length>0&&plainInputTags.every(tag=>/data-arya-type=/.test(tag)), 'Every plain app input must declare its TextBox type.');
assert.ok(appCoreCode.includes('input.dataset.aryaType=') && loadPlanningCode.includes('data-arya-type=') && usersDashboardCode.includes('input.dataset.aryaType=') && readAsset('js/arya-chart-engine.js').includes('data-arya-type=') && referenceReportsImportCode.includes('data-arya-type="text"'), 'Dynamic forms, filters and modal inputs must select a TextBox type.');
assert.match(readAsset('desktop-dialog.html'), /id="promptInput"[^>]*data-arya-type="text"/, 'Desktop prompt input must use the shared TextBox base.');
assert.ok(readAsset('js/arya-chart-engine.js').includes('step="(?:any|0?\\.\\d+)"'), 'Chart decimal settings must use the decimal TextBox type.');
assert.ok(comboCode.includes('function enhanceSelect('), 'Modern combo control is missing.');
assert.ok(listCode.includes('function enhanceListBox(sel)'), 'Modern listbox control is missing.');
assert.ok(textCode.includes('window.AryaControls=') && textCode.includes('api.textbox=') && textCode.includes('api.text=api.textbox'), 'Central text control registration is missing.');
assert.ok(controlsCode.includes('registerControl("combo"'), 'Central combo control registration is missing.');
assert.ok(controlsCode.includes('registerControl("listbox"'), 'Central listbox control registration is missing.');
assert.ok(controlsCode.includes('registerControl("date"'), 'Central date control registration is missing.');
assert.ok(controlsCode.includes('registerControl("time"'), 'Central time control registration is missing.');
assert.ok(timeCode.includes('function enhanceTime('), 'Shared time picker implementation is missing.');
assert.ok(timeCode.includes('["ساعت","دقیقه","ثانیه"]'), 'Custom time picker must support hours, minutes and seconds.');
assert.ok(timeCode.includes('arya-time-column'), 'Time picker must use the custom button-based spinner.');
assert.ok(html.includes('data-mc-list="pellas"') && html.includes('data-mc-list="base-categories-id"') && html.includes('data-mc-list="fuel-types"') && html.includes('data-mc-list="devices"') && html.includes('data-mc-list="contractors"') && html.includes('data-mc-list="base-mappings"'), 'All editable list groups must be connected to the custom controls.');
assert.ok(apiCode.includes('/fuel/types/manage') && apiCode.includes('/fuel/types/{id:int}/status'), 'Fuel type management API is incomplete.');
assert.ok(apiCode.includes('AddPolicy("ManagerOrAdmin"') && apiCode.includes('RequireAuthorization("ManagerOrAdmin")'), 'Fuel type management endpoints must require Admin or Manager role.');
assert.ok(comboCode.includes('listProvider().load(managerKey);'), 'Managed controls must load the full option set.');
assert.ok(comboCode.includes('input.addEventListener("input",()=>{sync();if(!host.classList.contains("open")){open(true);return}render()});'), 'Combo search must filter rendered rows only, preserve the current selection and keep the first typed character.');
assert.ok(listCode.includes('search.addEventListener("input",draw);'), 'ListBox search must filter rendered rows only.');
assert.ok(apiCode.includes('startSeconds=input.StartTime.Value.Hour*3600') && apiCode.includes('endSeconds=input.EndTime.Value.Hour*3600'), 'Hour duration calculations must preserve seconds precision.');

assert.ok(comboCode.includes('listProvider().remove(managerKey,itemData)') && listCode.includes('listProvider().remove(managerKey,managed)'), 'Combo/listbox CRUD actions are missing.');

assert.ok(dateCode.includes('function enhanceDate('), 'Shared date adapter is missing.');
assert.ok(dateCode.includes('window.AryaControlsDateParser=Object.freeze({parse:parseBuiltin})'),
  'The shared DatePicker module must expose its built-in parser for the application adapter.');
assert.ok(dateCode.includes('a[2].length===2?1400+Number(a[2])'),
  'The shared parser must interpret D/M/YY as Jalali year 14YY.');
assert.ok(dateCode.includes('textBox.init(input,{type:"date"') &&
  dateCode.includes('getComputedStyle(layoutHost).direction') &&
  dateCode.includes('textApi.setAdornment(layoutDirection==="rtl"?"start":"end",calendarButton)'),
  'DatePicker must use the shared TextBox base and the layout-aware adornment slot.');
assert.doesNotMatch(dateCode, /createClearButton|attachMessage|input\.setCustomValidity/,
  'DatePicker must not own an input, clear, message, or validation shell.');
assert.ok(textCode.includes('requiredAfterInteraction') && textCode.includes('el.__aryaUserInteracted'),
  'Required date validation must wait until the user interacts with the field.');
assert.ok(textCode.includes('const dateSanitize=v=>String(v??"").replace(') && textCode.includes('.slice(0,10);') && textCode.includes('10,"right","preserve"'),
  'Date TextBox must preserve quick-entry separators before Jalali parsing.');
const dateFieldTags=[...html.matchAll(/<input\b(?=[^>]*\bclass=["'][^"']*\bdate-display\b[^"']*["'])[^>]*>/gi)].map(match=>match[0]);
assert.equal(dateFieldTags.length,19,'All 19 date fields must use the shared DatePicker.');
assert.ok(dateFieldTags.every(tag=>!/\breadonly\b/i.test(tag)),'All date fields must be editable, not readonly display shells.');
assert.doesNotMatch(appCoreCode, /function\s+parseManualDate\s*\(/,
  'The application must not keep a duplicate manual date parser.');
assert.ok(appCoreCode.includes('window.AryaControlsDateParser?.parse'),
  'The application DatePicker adapter must delegate parsing to the shared library parser.');
assert.ok(controlsCode.includes('input[type=time]'), 'Time inputs are not routed through the shared registry.');
assert.ok(textCode.includes('const nationalCodeValid='), 'Iranian national code validation is missing.');
assert.ok(textCode.includes('el.setCustomValidity(error)'), 'Custom validation must block invalid form submissions.');

assert.ok(textCode.includes('mobile:make(') && textCode.includes('decimal:make('), 'Mobile and decimal input modes are missing.');
assert.ok(textCode.includes('native==="number"?(el.step==="1"?"integer":"decimal")'), 'Integer and decimal modes must be inferred from native number input steps.');

assert.match(html, /name="nationalId"[^>]*data-arya-mode="nationalCode"/, 'Contractor national code field is not connected to the shared validator.');

assert.ok(controlsCode.includes('modules:()=>[...controlModules.keys()]'), 'Shared control registry API is missing.');
assert.ok(controlsCode.includes('select[multiple]'), 'Modern multi-select controls are not registered.');
assert.ok(comboCode.includes('event.key==="ArrowDown"'), 'Modern combo keyboard navigation is missing.');
assert.ok(controlsCode.includes('new MutationObserver'), 'Dynamically created controls must also be enhanced.');
assert.ok(coreCss.includes('arya-modern-field'), 'Modern text input styles are missing.');
assert.ok(controlsCss.includes('arya-modern-combo'), 'Modern combo styles are missing.');
assert.ok(controlsCss.includes('arya-modern-listbox'), 'Modern listbox styles are missing.');
assert.ok(controlsCss.includes('arya-modern-time'), 'Modern time control styles are missing.');
assert.ok(controlsCss.includes('arya-time-panel'), 'Time picker panel styles are missing.');
assert.ok(coreCss.includes(':root[data-theme="dark"]') && coreCss.includes('--arya-control-bg'), 'Modern controls must follow Arya dark theme tokens.');
assert.ok(comboCode.includes('input.disabled=sel.disabled'), 'Combo disabled state must follow the native select.');
assert.ok(controlsCode.includes('data-arya-internal'), 'Internal picker controls must not be enhanced recursively.');
assert.ok(controlsCode.includes('function normalizeControlText(') && controlsCode.includes('function scoreControlOption('), 'Persian-aware combo search and ranking are missing.');
assert.ok(coreCode.includes('normalizeDigits=value') && coreCode.includes('n-0x660'), 'Arabic zero digit normalization is missing.');
assert.ok(textCode.includes('money:make(') && textCode.includes('mobile:make(') && textCode.includes('nationalcode:make('), 'Reference text modes are incomplete.');
assert.ok(textCode.includes('const dateValid='), 'Shamsi date validation adapter is missing.');
assert.ok(coreCss.includes('height:40px') && coreCss.includes('align-items:center'), 'Reference-sized text controls are missing.');
assert.ok(coreCss.includes('.arya-clear{') && coreCss.includes('position:static'), 'Clear button must stay in the field layout.');
assert.ok(controlsCss.includes('.arya-modern-listbox .arya-listbox-option'), 'ListBox reference styles are incomplete.');
assert.ok(listCode.includes('search.disabled=sel.disabled') && listCode.includes('item.disabled=sel.disabled||option.disabled'), 'ListBox disabled state must follow the native select and its options.');
assert.ok(listCode.includes('normalizeControlText(search.value)'), 'ListBox search must normalize Persian and Arabic characters.');
assert.ok(controlsCss.includes('.arya-modern-listbox.disabled') && controlsCss.includes('.arya-modern-listbox.arya-invalid'), 'ListBox disabled and invalid styles are missing.');
assert.ok(controlsCss.includes('.arya-modern-combo .arya-combo-input') && comboCode.includes('input.setAttribute("role","combobox")'), 'Direct-search ComboBox presentation is missing.');
assert.ok(controlsCode.includes(':not([data-arya-internal])'), 'Central registry must exclude internal control widgets.');


const chartBuilderPath = htmlPath.replace('index.html', 'chart-builder.html');
const chartBuilder = fs.readFileSync(chartBuilderPath, 'utf8');
new Function(chartBuilderCode);
const chartScripts = [...chartBuilder.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert.ok(chartScripts.length > 0, 'Chart builder must contain its chart engine.');
assert.equal(chartScripts.filter(match => match[1].trim()).length, 0, 'Chart builder must not contain inline JavaScript.');
assert.ok(chartBuilder.includes('/js/arya-module-loader.js'), 'Chart builder must load Modern Controls 2 through the central module loader.');
assert.doesNotMatch(chartBuilder, /\/js\/modern-controls\.js\?v=/, 'Chart builder must not load legacy controls.');
assert.ok(chartBuilderCode.includes('arya-chart-data'), 'Chart builder must accept report data from Arya.');
assert.ok(chartBuilderCss.includes('--bg:var(--arya-control-soft)') && chartBuilderCss.includes('--card:var(--arya-control-bg)') && chartBuilderCss.includes('--ink:var(--arya-control-ink)') && chartBuilderCss.includes('--line:var(--arya-control-border)'), 'Chart builder surfaces and text must use shared control theme tokens.');
assert.doesNotMatch(chartBuilderCss,/--(?:bg|card|ink|line):#[0-9a-f]{3,8}/i, 'Chart builder must not hardcode surface or text theme colors.');
assert.match(clientCode, /function openAryaChartBuilder\s*\(/, 'Arya report-to-chart bridge is missing.');
assert.match(clientCode, /const columns=\[0,1,2,3,7,8,9\]/, 'Monthly contractor report chart mapping is missing.');
assert.ok(chartBuilderCode.includes("type:'bar'") && chartBuilderCode.includes("stacked:'ستونی انباشته'"), 'Column chart modes are incomplete.');
for (const chartType of ['hbar','line','area','scatter','pie','donut','radar','gauge']) {
 assert.ok(chartBuilderCode.includes(chartType+':'), 'Missing chart type: '+chartType);
}
assert.ok(chartBuilderCode.includes("png.onclick=") && chartBuilderCode.includes("svg.onclick="), 'PNG and SVG exports must be available.');
assert.ok(chartBuilderCode.includes("localStorage.setItem('chart'"), 'Chart settings persistence is missing.');
assert.ok(chartBuilderCode.includes("localStorage.getItem('arya-chart-data')"), 'Report data import is missing.');
assert.ok(chartEngineCode.includes("o.rtl") && chartEngineCode.includes("o.persian"), 'Persian and RTL chart options are missing from the shared engine.');
assert.ok(chartBuilderCode.includes("function parse()") && chartBuilderCode.includes("function draw()"), 'Chart data parsing or rendering is missing.');
assert.ok(html.includes('dir="rtl"') && html.includes('lang="fa"'), 'Arya UI must remain Persian RTL.');
assert.ok(clientCode.includes('function openAryaChartBuilder()'), 'Report chart launch action is missing.');
assert.ok(textCode.includes('TYPES=Object.freeze({') && textCode.includes('textarea'), 'Text input and textarea coverage is missing.');
assert.ok(controlsCode.includes('window.AryaModernControlsV2') && controlsCode.includes('arya-v2-combo-field'), 'Modern Controls 2 combo bridge is missing.');
assert.ok(controlsCss.includes('arya-v2-combo-field') && coreCss.includes('.arya-clear{'), 'Modern Controls 2 visual layer is missing.');
assert.doesNotMatch(html, /\/js\/modern-controls\.js\?v=/, 'Legacy controls script must not be loaded.');
assert.doesNotMatch(html, /\/css\/modern-controls\.css\?v=/, 'Legacy controls stylesheet must not be loaded.');

assert.ok(controlsCode.includes('select[multiple]'), 'Multi-select controls are not registered.');

/* وضعیت: آزمون رگرسیون فهرست کشویی و صفحه‌بندی عملیات؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
assert.ok(comboCode.includes('popup.setAttribute("popover","manual")'), 'ComboBox popup must use the browser top layer.');
assert.ok(comboCode.includes('popup.showPopover()') && comboCode.includes('popup.hidePopover()'), 'ComboBox must open and close its top-layer popup.');
assert.ok(comboCode.includes('style.setProperty("top",top+"px","important")'), 'ComboBox top-layer positioning must override form-level popup rules.');
assert.ok(controlsCss.includes('.arya-combo-popup:popover-open{display:block!important'), 'Open ComboBox popovers must remain visible.');
assert.ok(operationsCode.includes('const operationPageSize=100'), 'Operation lists must use bounded page sizes.');
assert.ok(operationsCode.includes('loadRecords(true)') && operationsCode.includes('loadHours(true)') && operationsCode.includes('loadFuel(true,false)'), 'Operation list pagination actions are missing.');
assert.ok(operationsCode.includes('historyPageSize') && !operationsCode.includes('while(offset<Number(first.total||0))'), 'Audit history must not download every page in one request flow.');
assert.ok(apiCode.includes('Take(Math.Clamp(take??100,1,500))') && apiCode.includes('OFFSET {offset} LIMIT {pageSize}'), 'Weight, hours and fuel endpoints must enforce bounded pagination.');
assert.ok(apiCode.includes('MapGet("/operations/weight/{id:long}"') && apiCode.includes('MapGet("/operations/hours/{id:long}"') && apiCode.includes('MapGet("/operations/fuel/{id:long}"'), 'Operation edit forms must fetch a single record by ID.');
assert.ok(apiCode.includes('MapGet("/fuel/purchases"') && apiCode.includes('Take(Math.Clamp(take??100,1,500))'), 'Fuel purchase history must be paginated.');
assert.ok(apiCode.includes('EF.Functions.ILike'), 'Operation search and result counts must use consistent case-insensitive filtering.');
assert.ok(operationsCode.includes("loadFuelPurchases(true)") && operationsCode.includes("renderOperationPager('fuelPurchases','fuelPurchaseRows')"), 'Fuel purchase list pagination UI is missing.');



const e2ePath = htmlPath.replace('src/IRP.Api/wwwroot/index.html', 'e2e/irp-preview.mjs');
const e2eCode = fs.readFileSync(e2ePath, 'utf8');
const e2eSyntax = require('node:child_process').spawnSync(process.execPath, ['--check', e2ePath], { encoding: 'utf8' });
assert.equal(e2eSyntax.status, 0, 'Browser E2E module must be valid native ECMAScript module syntax. ' + (e2eSyntax.stderr || e2eSyntax.stdout || ''));
assert.ok(e2eCode.includes('.mc-control-add') && e2eCode.includes('.mc-list-edit') && e2eCode.includes('.mc-list-delete'), 'Browser E2E must exercise actual list manager CRUD buttons.');
assert.ok(e2eCode.includes('.mc-listbox-search'), 'Browser E2E must exercise ListBox search behavior.');
console.log('Web client, login, modern controls and chart builder checks passed.');

const apiRoot = path.resolve(path.dirname(htmlPath), '..');
const sourceRoot = path.resolve(apiRoot, '..');
const desktopRoot = path.join(sourceRoot, 'IRP.Desktop');
const updaterRoot = path.join(sourceRoot, 'IRP.Updater');
const setupRoot = path.join(sourceRoot, 'IRP.OnlineSetup');
const lineCount = file => fs.readFileSync(file, 'utf8').split(/\r?\n/).length;
for (const module of [
  'ApiServiceRegistration.cs',
  'ApiMiddlewarePipeline.cs',
  'ApplicationDatabaseInitializer.cs',
  'LegacyPostgresSchemaUpgrade.cs',
  'ApplicationSeedInitializer.cs'
]) assert.ok(fs.existsSync(path.join(apiRoot, module)), `API infrastructure module ${module} is missing.`);
assert.ok(!fs.existsSync(path.join(apiRoot, 'Contracts.cs')), 'Monolithic API contracts file must remain removed.');
assert.ok(fs.readdirSync(path.join(apiRoot, 'Contracts')).filter(file => file.endsWith('.cs')).length >= 7,
  'API contracts must be separated by domain.');
assert.ok(lineCount(path.join(apiRoot, 'Program.cs')) < 40, 'API Program.cs must remain a thin composition root.');
assert.ok(lineCount(path.join(desktopRoot, 'MainWindow.cs')) < 100 &&
  fs.existsSync(path.join(desktopRoot, 'MainWindow.Startup.cs')),
  'Windows host startup must remain outside the MainWindow shell.');
assert.ok(lineCount(path.join(updaterRoot, 'UpdateManagerForm.cs')) < 100 &&
  ['Ui', 'InstallLocation', 'Transfer', 'Helpers'].every(part =>
    fs.existsSync(path.join(updaterRoot, `UpdateManagerForm.${part}.cs`))),
  'Standalone updater responsibilities must remain split into independent partial modules.');
assert.ok(lineCount(path.join(setupRoot, 'Program.cs')) < 80 &&
  ['Ui', 'Bridge', 'Install', 'Helpers'].every(part =>
    fs.existsSync(path.join(setupRoot, `OnlineSetupForm.${part}.cs`))),
  'Online installer responsibilities must remain split into independent partial modules.');
