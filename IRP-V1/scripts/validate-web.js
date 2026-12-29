// وضعیت: اعتبارسنجی مهاجرت کنترل‌های مستقل، نبود وابستگی اجرایی Legacy، قرارداد تقویم و کش آفلاین.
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
assert.doesNotMatch(appCoreSource, /window\.AryaDateAdapter\s*=|datePickerPopup|renderDatePicker|openDatePicker|closeDatePicker/, 'The calendar engine and popup must not be owned by app-core.');
const calendarPickerSource = fs.readFileSync(path.join(path.dirname(htmlPath), 'arya/arya-calendar-picker.js'), 'utf8');
assert.match(calendarPickerSource, /window\.AryaDateAdapter\s*=\s*\{\s*parse:parseConfiguredCalendarDate/, 'The standalone Arya calendar module must own its three-calendar engine.');
assert.ok(calendarPickerSource.includes('class AryaCalendarPicker') && calendarPickerSource.includes('render()') && calendarPickerSource.includes('open()') && calendarPickerSource.includes('commit()') && calendarPickerSource.includes('window.refreshDateControls') && calendarPickerSource.includes('data-arya-internal'), 'The standalone Arya calendar component must own popup, navigation, input commits, refresh and legacy isolation.');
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
assert.doesNotMatch(html, /modern-controls-v2\.(?:js|css)\?v=/, 'The application must not hardcode legacy control asset versions.');
assert.ok(html.includes('/js/arya-list-manager.js?v=1.0.2'), 'List manager must load as an independent Arya module.');
assert.equal(moduleManifest.version, '1.0.53', 'Module manifest cache version must match the Kashi controls build.');
assert.equal(assetVersions.shellCacheVersion, 141, 'Service-worker shell cache must match the independent controls build.');
assert.equal(assetVersions.assets['/arya/arya.css'], '1.0.0', 'Independent calendar stylesheet must be versioned for offline use.');

assert.equal(assetVersions.assets['/js/modern-controls-v2.js'], undefined, 'Disabled legacy Modern Controls must not be included in the offline shell asset list.');
assert.equal(assetVersions.assets['/js/arya-module-loader.js'], '1.0.29', 'Module loader asset version must match index and service worker.');
const aryaControls = moduleManifest.modules.aryaControls;
assert.ok(aryaControls?.enabled && aryaControls.version === '1.0.0' && aryaControls.script === '/arya/arya-controls.js' && aryaControls.stylesheet === '/vendor/kashi/kashi.nofont.css', 'The independent Arya controls package must be enabled in the packaged application.');
assert.equal(moduleManifest.modules.modernControls.enabled, false, 'Legacy Modern Controls must be disabled in packaged application builds.');
assert.equal(moduleManifest.modules.aryaControls.enabled, true, 'Independent Arya controls must be enabled in the source and packaged manifest.');
assert.equal(moduleManifest.modules.modernControls.kashi, undefined, 'Legacy Modern Controls must not own the independent Arya controls package.');
const legacyAssets = [...Object.values(moduleManifest.modules.modernControls).filter(value => typeof value === 'string' && value.startsWith('/')), '/js/modern-controls-v2.js?v=2.0.16', '/css/modern-controls-v2.css?v=2.0.15'];
assert.ok(legacyAssets.every(asset => !moduleManifest.precache.includes(asset)), 'Disabled legacy controls must not be included in the offline precache.');
assert.ok(moduleLoaderCode.includes('if (legacy && legacy.enabled === true)'), 'The central loader must fail closed unless legacy controls are explicitly enabled.');
assert.ok(moduleManifest.precache.includes(aryaControls.script) && moduleManifest.precache.includes(aryaControls.stylesheet) && moduleManifest.precache.includes(aryaControls.themeStylesheet), 'Independent Arya controls entry, theme and stylesheet must be precached.');
assert.ok(moduleManifest.precache.some(asset => asset.startsWith('/vendor/kashi/elements/') && asset.endsWith('.js')), 'All lazy-loaded Kashi control chunks must be precached.');
assert.ok(moduleManifest.modules.aryaTextBox?.enabled && moduleManifest.modules.aryaTextBox.script === '/arya/arya-textbox.js?v=1.0.0' && moduleManifest.modules.aryaTextBox.stylesheet === '/arya/arya-textbox.css?v=1.0.0', 'The standalone TextBox must be registered independently in the module manifest.');
assert.ok(moduleManifest.precache.includes(moduleManifest.modules.aryaTextBox.script) && moduleManifest.precache.includes(moduleManifest.modules.aryaTextBox.stylesheet), 'Standalone TextBox assets must be precached for offline use.');
assert.ok(moduleLoaderCode.includes('var textBox = modules.aryaTextBox') && moduleLoaderCode.includes('if (textBox && textBox.enabled !== false)'), 'The central loader must load TextBox independently of legacy controls.');
assert.doesNotMatch(moduleLoaderCode, /legacy\.textScript/, 'The application loader must not load the legacy TextBox enhancer.');
assert.ok(!html.includes('data-mc-list'), 'Application lists must not retain legacy Modern Controls list attributes.');
assert.ok(html.includes('/js/arya-module-loader.js'), 'The central loader must load independent Arya controls.');
const pageModules = [
  { page: 'chart-builder.html', js: 'js/arya-chart-builder.js?v=1.0.1', css: 'css/arya-chart-builder.css?v=1.0.2' },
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
assert.doesNotMatch(coreCss + controlsCss + controlsExtendedCss, /(?:background(?:-color)?|color)\s*:\s*#[0-9a-f]{3,8}\b/i, 'Dropdown surfaces must not hardcode surface or text colors.');
const aryaControlsCss = fs.readFileSync(htmlPath.replace('index.html', 'arya/arya-controls.css'), 'utf8');
const chartEngineSource = fs.readFileSync(htmlPath.replace('index.html', 'js/arya-chart-engine.js'), 'utf8');
const usersDashboardSource = fs.readFileSync(htmlPath.replace('index.html', 'js/arya-users-dashboard.js'), 'utf8');
const buildKashiSource = fs.readFileSync(path.resolve(__dirname, 'build-kashi-vendor.mjs'), 'utf8');
// وضعیت: مسیر گالری تست از ریشهٔ اسکریپت resolve می‌شود و به IRP-V1/e2e/controls-gallery.html می‌رسد.
const gallerySource = fs.readFileSync(path.resolve(__dirname, '../e2e/controls-gallery.html'), 'utf8');
new Function(aryaControlsSource.replace(/^import .*;\s*/m, ''));
new Function(standaloneTextCode);
assert.doesNotMatch(aryaControlsSource, /window\.(?:ModernControls|ModernControlsCore|AryaControlsCore|AryaModernControls)/, 'Independent Arya controls must not depend on either legacy controls family.');
assert.doesNotMatch(standaloneTextCode, /ModernControls|data-mc-/, 'Standalone TextBox must not use legacy globals or markers.');
assert.doesNotMatch(appCoreSource, /ModernControlsDateParser|AryaModernControls|AryaControlsCore/, 'Arya date parsing must not depend on legacy control APIs.');
new Function(chartEngineSource);
assert.doesNotMatch(chartEngineSource, /AryaModernControls|AryaControlsCore|\.arya-modern-(?:combo|choice|button)|\.mc-modern-/, 'Chart settings must use independent Arya controls without legacy selectors.');
assert.ok(chartEngineSource.includes("window.AryaChartEngine={version:'1.4.4'"), 'Chart engine public version must match its asset version.');
assert.doesNotMatch(usersDashboardSource, /AryaControlsCore|\.arya-modern-(?:combo|listbox|date|time)|\.mc-modern-/, 'Custom dialogs must not depend on legacy control APIs or selectors.');
assert.match(usersDashboardSource, /arya-combobox,arya-select,arya-date-picker,arya-calendar-picker/, 'Custom dialogs must identify their source through public Arya control tags.');
assert.doesNotMatch(operationsCode, /\.date-display\[data-date-key=/, 'Operations must not reach into the calendar display input.');
assert.ok(operationsCode.includes('picker.value=value||\'\''), 'Contractor edit must set calendar values through the public Arya picker API.');
assert.ok(buildKashiSource.includes('"/js/modern-controls-v2.js?v=2.0.16"') && buildKashiSource.includes('"/css/modern-controls-v2.css?v=2.0.15"'), 'Kashi build must exclude both legacy Modern Controls assets from offline precache.');
assert.doesNotMatch(listManagerCode, /AryaModernControls/, 'Managed lists must not call the legacy list provider bridge.');
assert.ok(aryaControlsSource.includes('configureManagedCombobox') && aryaControlsSource.includes('configureLists(provider)') && aryaControlsSource.includes('refreshLists(key)'), 'Independent managed ComboBox provider API is incomplete.');
assert.ok(['provider.add(key, query)','provider.edit(key, row, this)','provider.remove(key, row, this)','provider.restore(key, row)'].every(part => aryaControlsSource.includes(part)), 'Managed ComboBox add, edit, delete and restore actions are incomplete.');
assert.ok(aryaControlsSource.includes('get options()') && aryaControlsSource.includes('get selectedIndex()') && aryaControlsSource.includes('_setChoiceOptions(value)'), 'Arya Select/ComboBox compatibility API is incomplete.');
assert.ok(aryaControlsSource.includes('arya-time-picker') && aryaControlsSource.includes('arya-date-picker') && aryaControlsSource.includes('arya-file-upload'), 'Arya Kashi control wrappers are incomplete.');
assert.ok(standaloneTextCode.includes('window.AryaTextBox') && standaloneTextCode.includes('customElements.define("arya-textbox"'), 'Standalone Base TextBox API is missing.');
assert.ok(standaloneTextCode.includes('const TYPES=Object.freeze({') && ['text','multiline','integer','decimal','money','mobile','tel','nationalcode','postalcode','email','url','password','search','date','time','combo','listsearch','gridcell'].every(type=>standaloneTextCode.includes(type+':make(')), 'Standalone TextBox type registry is incomplete.');
assert.ok(standaloneTextCode.includes('get required()') && standaloneTextCode.includes('get disabled()') && standaloneTextCode.includes('get readOnly()') && standaloneTextCode.includes('update(props={})'), 'Standalone TextBox runtime instance contract is incomplete.');
assert.ok(standaloneTextCss.includes('.arya-modern-field{') && standaloneTextCss.includes('.arya-clear{') && standaloneTextCss.includes('.arya-field-message'), 'Standalone TextBox styling and validation messages are missing.');
// وضعیت: اعتبارسنجی تم کنترل‌های مستقل آریا بر اساس توکن معنایی واقعی Kashi انجام می‌شود.
assert.ok(aryaControlsCss.includes('.arya-combobox-actions') && aryaControlsCss.includes('arya-time-picker') && aryaControlsCss.includes('--k-bg-primary'), 'Independent Kashi controls theme and managed-list styles are missing.');
assert.ok(calendarPickerSource.includes('parse:parseConfiguredCalendarDate') && calendarPickerSource.includes('calendars:Object.freeze({jalali:"persian",gregorian:"gregory",hijri:"islamic-umalqura"})'), 'Standalone Arya date parser must expose Jalali, Gregorian and Umm al-Qura calendars independently of legacy controls.');
assert.ok(chartEngineSource.includes('<arya-select data-chart-setting=') && chartEngineSource.includes('window.AryaControls?.scan?.(dialog)'), 'Dynamic chart settings must use Arya Select and the independent controls scanner.');
assert.ok(gallerySource.includes('<arya-textbox') && gallerySource.includes('<arya-combobox') && gallerySource.includes('<arya-date-picker') && gallerySource.includes('<arya-time-picker') && gallerySource.includes('<arya-file-upload'), 'Controls gallery must demonstrate the independent Arya controls.');
assert.ok(gallerySource.includes('window.AryaControls.configureLists') && !/ModernControls|data-mc-/.test(gallerySource), 'Controls gallery must not depend on legacy controls.');
assert.equal((html.match(/<arya-select\b/gi) || []).length, 28, 'All plain selects must use Arya Select.');
assert.equal((html.match(/<arya-combobox\b/gi) || []).length, 11, 'All managed lists must use Arya Combobox.');
assert.equal((html.match(/<arya-time-picker\b/gi) || []).length, 5, 'All time inputs must use Arya Time Picker.');
assert.equal((html.match(/<arya-checkbox\b/gi) || []).length, 2, 'All application checkboxes must use Arya Checkbox.');
assert.equal((html.match(/<arya-file-upload\b/gi) || []).length, 1, 'XLSX import must use Arya File Upload.');
assert.doesNotMatch(html, /<select\b|<input\b[^>]*type=["'](?:time|checkbox|file)["']/i, 'No native select, time, checkbox or file control may remain in application markup.');
assert.doesNotMatch(html, /data-mc-list/, 'Application markup must not retain legacy list attributes.');
assert.ok(html.includes('data-arya-list="devices"') && html.includes('data-arya-list="pellas"') && html.includes('data-arya-list="fuel-types"'), 'All managed list groups must use the Arya list provider contract.');
assert.ok(apiCode.includes('/fuel/types/manage') && apiCode.includes('/fuel/types/{id:int}/status'), 'Fuel type management API is incomplete.');
assert.ok(apiCode.includes('AddPolicy("ManagerOrAdmin"') && apiCode.includes('RequireAuthorization("ManagerOrAdmin")'), 'Fuel type management endpoints must require Admin or Manager role.');
assert.ok(apiCode.includes('startSeconds=input.StartTime.Value.Hour*3600') && apiCode.includes('endSeconds=input.EndTime.Value.Hour*3600'), 'Hour duration calculations must preserve seconds precision.');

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
