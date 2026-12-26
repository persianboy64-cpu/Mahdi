// وضعیت: آزمون رگرسیون ModernControls؛ مقدار اصلی گزینه‌های native در نگاشت به داده‌های مدیریتی حفظ می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('../src/IRP.Api/wwwroot/index.html', import.meta.url), 'utf8');
const controls = readFileSync(new URL('../src/IRP.Api/wwwroot/js/modern-controls-v2.js', import.meta.url), 'utf8');
const controlsCss = readFileSync(new URL('../src/IRP.Api/wwwroot/css/modern-controls-v2.css', import.meta.url), 'utf8');
const coreCss = readFileSync(new URL('../src/IRP.Api/wwwroot/controls/controls.css', import.meta.url), 'utf8');const core = readFileSync(new URL('../src/IRP.Api/wwwroot/controls/core.js', import.meta.url), 'utf8');const textModule = readFileSync(new URL('../src/IRP.Api/wwwroot/controls/text.js', import.meta.url), 'utf8');
const comboModule=readFileSync(new URL('../src/IRP.Api/wwwroot/controls/combo.js',import.meta.url),'utf8');const listModule=readFileSync(new URL('../src/IRP.Api/wwwroot/controls/listbox.js',import.meta.url),'utf8');const dateModule=readFileSync(new URL('../src/IRP.Api/wwwroot/controls/date.js',import.meta.url),'utf8');const timeModule=readFileSync(new URL('../src/IRP.Api/wwwroot/controls/time.js',import.meta.url),'utf8');const buttonModule=readFileSync(new URL('../src/IRP.Api/wwwroot/controls/button.js',import.meta.url),'utf8');const checkboxModule=readFileSync(new URL('../src/IRP.Api/wwwroot/controls/checkbox.js',import.meta.url),'utf8');const radioModule=readFileSync(new URL('../src/IRP.Api/wwwroot/controls/radio.js',import.meta.url),'utf8');const fileModule=readFileSync(new URL('../src/IRP.Api/wwwroot/controls/file.js',import.meta.url),'utf8');const appCss = readFileSync(new URL('../src/IRP.Api/wwwroot/css/arya-app.css', import.meta.url), 'utf8');
const chartEngine = readFileSync(new URL('../src/IRP.Api/wwwroot/js/arya-chart-engine.js', import.meta.url), 'utf8');
const moduleLoader = readFileSync(new URL('../src/IRP.Api/wwwroot/js/arya-module-loader.js', import.meta.url), 'utf8');
const moduleManifest = JSON.parse(readFileSync(new URL('../src/IRP.Api/wwwroot/modules/manifest.json', import.meta.url), 'utf8'));
const managerModule = readFileSync(new URL('../src/IRP.Api/wwwroot/js/arya-list-manager.js', import.meta.url), 'utf8');
const managerMatch = managerModule.match(/const aryaListManager=(\{[\s\S]*?\n\});/);
assert.ok(managerMatch, 'Could not extract the actual Arya list manager from its module.');
const managerSource = managerMatch[1];
const appDashboard = readFileSync(new URL('../src/IRP.Api/wwwroot/js/arya-users-dashboard.js', import.meta.url), 'utf8');

const applicationPageIds = [...html.matchAll(/id="(page-[^"]+)"/g)].map(match => match[1]);
assert.ok(applicationPageIds.length >= 10, 'Could not discover all application pages for the clear-button geometry audit.');
// وضعیت: آزمون چیدمان نوارهای عملیات، متن دسته‌بندی و سال شمسی؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
assert.equal((html.match(/class="toolbar arya-operation-filter"/g) || []).length, 2, 'Weight and hours filters must use the single-row responsive toolbar.');
assert.match(html, /class="field finance-category-field"/, 'Finance category must have the widened field layout.');
assert.match(appDashboard, /function formatJalaliYear\(year\)\{return new Intl\.NumberFormat\('fa-IR-u-nu-arabext',\{useGrouping:false\}\)\.format\(year\)\}/, 'Jalali year formatter must disable thousands grouping.');
assert.match(comboModule, /input\.title=measureContext\.measureText\(label\)\.width/, 'ComboBox must expose the full selected label as a title when it overflows.');
assert.match(appCss, /\.toolbar.arya-operation-filter\{[^}]*flex-wrap:nowrap/, 'Operation filter toolbars must stay on one row at desktop widths.');
assert.match(appCss, /\.toolbar.arya-operation-filter>\.arya-modern-field:has\(#recordSearch\),\.toolbar\.arya-operation-filter>\.arya-modern-field:has\(#hourSearch\)\{display:flex!important;flex:1 1 0!important;width:auto!important;min-width:280px!important;max-width:none!important/, 'Operation filter search must fill the remaining desktop toolbar width.');
assert.match(appCss, /\.toolbar.arya-operation-filter>\.date-control\{[^}]*min-width:130px/, 'Operation filter dates must have a 130px minimum width.');
assert.equal((core.match(/function createClearButton\(/g)||[]).length,1,'One shared clear-button factory.');assert.match(controls,/Core\.createClearButton/);
assert.equal((core.match(/className="arya-clear"/g)||[]).length,1,'One clear class factory.');
assert.doesNotMatch(controls,/arya-control-clear|arya-date-clear|arya-v2-list-clear/,'Legacy clear variants must not be created.');
assert.doesNotMatch(controlsCss,/arya-control-clear|arya-date-clear|arya-v2-list-clear/,'Legacy clear CSS variants must be removed.');

assert.match(appCss, /@media\(max-width:850px\)\{[\s\S]*?\.toolbar\.arya-operation-filter\{flex-wrap:wrap\}/, 'Operation filter toolbars may wrap on narrow screens.');


const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const loaderPage = await browser.newPage();
  await loaderPage.setContent('<!doctype html><html><head></head><body></body></html>');
  const loaderResult = await loaderPage.evaluate(({ source, manifest }) => {
    const writes = [];
    class MockRequest {
      open(method, url, async) { this.method = method; this.url = url; this.async = async; }
      send() { this.status = 200; this.responseText = JSON.stringify(manifest); }
    }
    Object.defineProperty(window, 'XMLHttpRequest', { value: MockRequest, configurable: true });
    Object.defineProperty(document, 'write', { value: markup => writes.push(markup), configurable: true });
    try { new Function(source)(); return { writes }; }
    catch (error) { return { writes, error: error.message }; }
  }, { source: moduleLoader, manifest: moduleManifest });
  assert.equal(loaderResult.error, undefined, 'Central module loader must run without error.');
  assert.deepEqual(loaderResult.writes, [
    '<link rel="stylesheet" href="' + moduleManifest.modules.modernControls.coreStylesheet + '">',
    '<link rel="stylesheet" href="' + moduleManifest.modules.modernControls.extendedStylesheet + '">',
    '<link rel="stylesheet" href="' + moduleManifest.modules.modernControls.stylesheet + '">',
    '<script src="' + moduleManifest.modules.modernControls.coreScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.textScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.comboScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.listScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.dateScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.timeScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.buttonScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.checkboxScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.radioScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.fileScript + '" defer></script>',
    '<script src="' + moduleManifest.modules.modernControls.script + '" defer></script>'
  ], 'Loader injects assets in dependency order.');
  await loaderPage.close();

  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.setContent(`
    <!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0}</style></head><body>
      <div id="weightToolbar" class="toolbar arya-operation-filter"><input id="recordSearch" placeholder="جست‌وجو در دستگاه، مبنا و نوع بار..." oninput="void 0"><span class="date-control"><input id="recordFromDisplay" class="date-display" data-date-key="recordFromDisplay" placeholder="از تاریخ"><input type="hidden" data-date-value="recordFromDisplay"></span><span class="date-control"><input id="recordToDisplay" class="date-display" data-date-key="recordToDisplay" placeholder="تا تاریخ"><input type="hidden" data-date-value="recordToDisplay"></span><button>اعمال فیلتر</button></div>
      <div id="hoursToolbar" class="toolbar arya-operation-filter"><input id="hourSearch" placeholder="جست‌وجو بر اساس کد دستگاه..." oninput="void 0"><span class="date-control"><input id="hourFromDisplay" class="date-display" data-date-key="hourFromDisplay" placeholder="از تاریخ"><input type="hidden" data-date-value="hourFromDisplay"></span><span class="date-control"><input id="hourToDisplay" class="date-display" data-date-key="hourToDisplay" placeholder="تا تاریخ"><input type="hidden" data-date-value="hourToDisplay"></span><button>اعمال فیلتر</button></div>
      <select id="comboPella" data-arya-list="pellas" required><option value="">انتخاب</option><option value="پله یک">پله یک</option></select>
      <div style="width:220px"><select id="comboLongLabel"><option value="long" selected>صورت‌وضعیت و درآمد عملیاتی بسیار طولانی برای آزمون متن کامل</option></select></div>
      <select id="listFuel" multiple data-arya-list="fuel-types" required><option value="F1">سوخت یک</option><option value="F2">سوخت دو</option></select>
      <select id="categoryId" data-arya-list="base-categories-id"></select>
      <select id="categoryName" data-arya-list="base-categories-name"></select>
      <select id="mapping" data-arya-list="base-mappings"></select>
      <select id="device" data-arya-list="devices"></select>
      <select id="deviceAll" data-arya-list="devices-all"></select>
      <select id="contractor" data-arya-list="contractors"></select>
      <input id="modernTime" type="time" value="08:30" required>
      <input id="modernAdd" data-arya-add="true" value="افزودن آزمایشی">
      <select id="singleList" data-arya-listbox required><option value="">انتخاب</option><option value="A">گزینه اول</option><option value="B">گزینه دوم</option></select>
      <input id="modernAmount" type="number" min="0" max="100" step="0.01" value="12.5">
      <form id="dateForm"><span class="date-control"><input id="modernDate" class="date-display" data-date-key="modernDate" value="1405/01/01" required><input type="hidden" data-date-value="modernDate" value="2026-03-21"></span></form>
      <div id="testModal" role="dialog" aria-modal="true" style="position:static;inset:auto;z-index:auto;pointer-events:auto"><span class="date-control"><input id="modalDate" class="date-display" data-date-key="modalDate" placeholder="تاریخ"><input type="hidden" data-date-value="modalDate"></span><div id="modalTextHost"><input id="modalText" value="متن پنجره" type="text"></div></div>
    </body></html>`);
  await page.evaluate(() => {
    const values = new Map();
    Object.defineProperty(window, 'localStorage', { configurable: true, value: {
      getItem: key => values.has(key) ? values.get(key) : null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key),
      clear: () => values.clear()
    }});
  });
  await page.addStyleTag({ content: appCss });await page.addStyleTag({ content: coreCss });await page.addStyleTag({ content: controlsCss });await page.addScriptTag({ content: core });await page.addScriptTag({ content: textModule });await page.addScriptTag({content:comboModule});await page.addScriptTag({content:listModule});await page.addScriptTag({content:dateModule});await page.addScriptTag({content:timeModule});await page.addScriptTag({content:buttonModule});await page.addScriptTag({content:checkboxModule});await page.addScriptTag({content:radioModule});await page.addScriptTag({content:fileModule});await page.addScriptTag({ content: chartEngine });await page.addScriptTag({ content: controls });
  await page.addScriptTag({ content: `
    const calendarName=()=> 'persian';
    const localTodayIso=()=> '2026-12-25';
    const fromIsoDate=s=>{const p=String(s||'').split('-').map(Number);return p.length===3&&p.every(Number.isFinite)?new Date(Date.UTC(p[0],p[1]-1,p[2])):new Date()};
    const toIsoDate=d=>d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');
    const getCalendarParts=d=>{const p=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric'}).formatToParts(d);return {year:Number(p.find(x=>x.type==='year')?.value),month:Number(p.find(x=>x.type==='month')?.value),day:Number(p.find(x=>x.type==='day')?.value)}};
    function parseManualDate(value){
 const raw=String(value||'').trim().replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\\s+/g,'');
 if(!raw)return null;
 let y,m,d;
 if(/^\\d{8}$/.test(raw)){y=Number(raw.slice(0,4));m=Number(raw.slice(4,6));d=Number(raw.slice(6,8))}
 else{
  const a=raw.split(/[\\\\/.-]/);
  if(a.some(x=>!/^\\d{1,4}$/.test(x)))return null;
  if(a.length===1){const today=getCalendarParts(fromIsoDate(localTodayIso()));y=today.year;m=today.month;d=Number(a[0])}
  else if(a.length===2){const today=getCalendarParts(fromIsoDate(localTodayIso()));y=today.year;d=Number(a[0]);m=Number(a[1])}
  else if(a.length===3){
   if(a[0].length===4){y=Number(a[0]);m=Number(a[1]);d=Number(a[2])}
   else if(a[2].length===4){d=Number(a[0]);m=Number(a[1]);y=Number(a[2])}
   else if(a[2].length===2){d=Number(a[0]);m=Number(a[1]);y=1400+Number(a[2])}
   else return null;
  }else return null;
 }
 if(!Number.isInteger(y)||!Number.isInteger(m)||!Number.isInteger(d)||y<1||m<1||m>12||d<1||d>31)return null;
 const iso=calendarDateToIso(y,m,d);if(!iso)return null;
 const p=getCalendarParts(fromIsoDate(iso));return p.year===y&&p.month===m&&p.day===d?iso:null
}
function calendarDateToIso(year,month,day){const calendar=calendarName(),gregorianYear=calendar==='gregory'?year:calendar==='islamic-umalqura'?Math.floor(year*.970224+621.5774):year+621,guess=new Date(Date.UTC(gregorianYear,month-1,Math.min(day,28)));for(let n=-370;n<=370;n++){const d=new Date(guess.getTime()+n*86400000),p=getCalendarParts(d);if(p.year===year&&p.month===month&&p.day===day)return toIsoDate(d)}return null}
function commitManualDateInput(input){
 const hidden=document.querySelector('[data-date-value="'+input.dataset.dateKey+'"]'),raw=input.value.trim();
 if(!raw){input.setCustomValidity('');if(hidden&&hidden.value){hidden.value='';hidden.dispatchEvent(new Event('change',{bubbles:true}))}return true}
 const iso=parseManualDate(raw);
 if(!iso){input.setCustomValidity('تاریخ معتبر نیست؛ نمونه: ۱۴۰۵/۰۱/۰۱');input.reportValidity();return false}
 input.setCustomValidity('');input.value=jalaliInputValue(iso);
 if(hidden&&hidden.value!==iso){hidden.value=iso;hidden.dispatchEvent(new Event('change',{bubbles:true}))}
 return true
}
function jalaliInputValue(iso){const p=getCalendarParts(fromIsoDate(iso));return [p.year,p.month,p.day].map(x=>String(x).padStart(2,'0')).join('/')}
  ` });
  await page.evaluate(() => window.AryaModernControls.configureDate({parse:parseManualDate,format:jalaliInputValue,commit:commitManualDateInput}));
  await page.evaluate(() => document.querySelectorAll('[data-date-value]').forEach(el => {
    el.dataset.changeCount = '0';
    el.addEventListener('change', () => { el.dataset.changeCount = String(Number(el.dataset.changeCount || 0) + 1); });
  }));
  await page.waitForFunction(() => document.querySelector('#recordSearch')?.parentElement?.classList.contains('arya-modern-field') && document.querySelector('#hourSearch')?.parentElement?.classList.contains('arya-modern-field'));
  const desktopFilters = await page.evaluate(() => ['recordSearch','hourSearch'].map(id => {
    const input = document.getElementById(id), host = input.parentElement, toolbar = host.closest('.arya-operation-filter');
    const dates = [...toolbar.querySelectorAll('.date-control')].map(el => el.getBoundingClientRect());
    const hostRect = host.getBoundingClientRect(), buttonRect = toolbar.querySelector(':scope > button').getBoundingClientRect();
    const style = getComputedStyle(input), canvas = document.createElement('canvas'), context = canvas.getContext('2d');
    context.font = style.font;
    const placeholderWidth = context.measureText(input.placeholder).width;
    const availableWidth = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    return { id, scrollFits: input.scrollWidth <= input.clientWidth, placeholderFits: placeholderWidth <= availableWidth, toolbarWidth: toolbar.getBoundingClientRect().width, hostWidth: hostRect.width, hostTop: hostRect.top, hostParent: {tag:host.parentElement?.tagName,className:host.parentElement?.className}, hostStyle: {flex:getComputedStyle(host).flex,minWidth:getComputedStyle(host).minWidth,display:getComputedStyle(host).display}, toolbarChildren:[...toolbar.children].map(node=>({tag:node.tagName,className:node.className})), dateRects: dates.map(rect => ({x:rect.x,y:rect.y,width:rect.width})), applyRect: {x:buttonRect.x,y:buttonRect.y,width:buttonRect.width}, datesOnSameRow: dates.every(rect => Math.abs((rect.top + rect.height / 2) - (hostRect.top + hostRect.height / 2)) < 2) && Math.abs((buttonRect.top + buttonRect.height / 2) - (hostRect.top + hostRect.height / 2)) < 2 };
  }));
  for (const result of desktopFilters) {
    assert.equal(result.scrollFits, true, result.id + ' input scrollWidth must not exceed clientWidth at 1280px.');
    assert.equal(result.placeholderFits, true, result.id + ' placeholder must be fully visible at 1280px: ' + JSON.stringify(result));
    assert.ok(result.hostWidth > 220, result.id + ' host must take the remaining toolbar width at 1280px.');
    assert.equal(result.datesOnSameRow, true, result.id + ' dates and apply button must remain on the same row at 1280px: ' + JSON.stringify(result));
  }
  await page.setViewportSize({ width: 360, height: 850 });
  const mobileFilters = await page.evaluate(() => ({
    documentFits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    inputsFit: ['recordSearch','hourSearch'].every(id => {
      const input = document.getElementById(id);
      return input.scrollWidth <= input.clientWidth;
    }),
    toolbars: [...document.querySelectorAll('.arya-operation-filter')].map(toolbar => ({width:toolbar.getBoundingClientRect().width,scrollWidth:toolbar.scrollWidth,children:[...toolbar.children].map(node=>({tag:node.tagName,className:node.className,width:node.getBoundingClientRect().width,right:node.getBoundingClientRect().right}))})),
    overflowers:[...document.querySelectorAll('body *')].map(el=>({tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',right:el.getBoundingClientRect().right,width:el.getBoundingClientRect().width})).filter(x=>x.right>document.documentElement.clientWidth+1).slice(0,12)
  }));
  assert.equal(mobileFilters.documentFits, true, 'The operation filter page must not overflow horizontally at 360px: ' + JSON.stringify(mobileFilters));
  assert.equal(mobileFilters.inputsFit, true, 'Operation search inputs must not overflow at 360px.');
  const yearFormatter = appDashboard.match(/function formatJalaliYear\(year\)\{return new Intl\.NumberFormat\('fa-IR-u-nu-arabext',\{useGrouping:false\}\)\.format\(year\)\}/)?.[0];
  assert.ok(yearFormatter, 'Jalali year formatter is missing from the application.');
  await page.addScriptTag({ content: yearFormatter });
  assert.equal(await page.evaluate(() => formatJalaliYear(1405)), '۱۴۰۵', 'Jalali year must not contain a thousands separator.');
  assert.equal(await page.locator('#comboLongLabel').locator('xpath=..').locator('.arya-combo-input').getAttribute('title'), 'صورت‌وضعیت و درآمد عملیاتی بسیار طولانی برای آزمون متن کامل', 'Long ComboBox values must expose their complete title.');
  await page.evaluate(source => {
    window.currentUserRole = 'Admin';
    window.$ = () => ({ value: '' });
    window.refreshDateControls = () => {};
    window.__calls = [];
    document.querySelector('#modernAdd').addEventListener('arya:add', event => { window.__textAddValue = event.detail.value; });
    window.__delegations = [];
    const rowsByPath = {
      '/api/pellas': [{ id: 11, name: 'پله یک', isActive: true }],
      '/api/base-categories': [{ id: 22, name: 'دسته یک', isActive: true }],
      '/api/base-mappings': [{ id: 33, cargoType: 'کلینکر', pella: 'پله یک', baseName: 'مبنا', baseCategoryName: 'دسته' }],
      '/api/fuel/types/manage': [{ id: 44, name: 'سوخت یک', isActive: true }, { id: 45, name: 'سوخت دو', isActive: true }],
      '/api/devices': [{ id: 55, code: 'D-55', name: 'لودر', isActive: false, canDelete: true }],
      '/api/contractors': [{ id: 66, name: 'پیمانکار', isActive: false, canDelete: true }]
    };
    window.api = async (url, options = {}) => {
      const method = (options.method || 'GET').toUpperCase();
      let body = null;
      if (options.body) { try { body = JSON.parse(options.body); } catch { body = options.body; } }
      window.__calls.push({ method, url, body });
      return method === 'GET' ? (rowsByPath[url] || []) : { ok: true };
    };
    window.aryaDialog = async type => type === 'confirm' ? true : 'نام جدید';
    for (const name of ['loadPellas','loadBaseCategories','loadBaseMappings','loadFuelTypes','loadDevices','loadContractors']) window[name] = async () => {};
    window.quickAdd = page => window.__delegations.push(['quickAdd', page]);
    window.go = page => window.__delegations.push(['go', page]);
    window.editDevice = id => window.__delegations.push(['editDevice', id]);
    window.editContractor = id => window.__delegations.push(['editContractor', id]);
    window.assignBaseMapping = id => window.__delegations.push(['assignBaseMapping', id]);
    window.setContractorStatus = async (id, active) => window.api('/api/contractors/' + id + '/status', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isActive: active })
    });
    const manager = (new Function('return (' + source + ')'))();
    window.AryaModernControls.configureLists(manager);
    window.__runManager = (method, ...args) => manager[method](...args);
  }, managerSource);

  const addText = page.locator('#modernAdd');
  await addText.locator('xpath=..').locator('.arya-text-add').click();
  assert.equal(await page.evaluate(() => window.__textAddValue), 'افزودن آزمایشی', 'ModernTextBox ShowAdd must raise the add event');
  const single = page.locator('#singleList'),singleHost=single.locator('xpath=..');
  await singleHost.locator('.arya-listbox-option').nth(1).click();
  assert.deepEqual(await single.evaluate(el => [...el.selectedOptions].map(x => x.value)), ['A'], 'Single-select ModernListBox must select the first item');
  await singleHost.locator('.arya-listbox-option').nth(2).click();
  assert.deepEqual(await single.evaluate(el => [...el.selectedOptions].map(x => x.value)), ['B'], 'Single-select ModernListBox must replace the prior selection');
  const chartResults = await page.evaluate(() => {
    const gauge=document.createElement('div'),donut=document.createElement('div'),line=document.createElement('div');
    gauge.id='chartGauge';donut.id='chartDonut';line.id='chartLine';
    document.body.append(gauge,donut,line);let selected=-1;
    AryaChartEngine.render(gauge,{type:'gauge',width:300,height:190,max:100,values:true,legend:'none'},{names:['مصرف'],labels:['بنزین'],series:[[65]]});
    AryaChartEngine.render(donut,{type:'donut',width:320,height:220,legend:'none'},{names:['تناژ'],labels:['الف','ب'],series:[[30,70]],onSelect:i=>selected=i});
    AryaChartEngine.render(line,{type:'line',width:320,height:200,legend:'none'},{names:['روند'],labels:['فروردین','اردیبهشت'],series:[[10,20]]});
    donut.querySelector('[data-chart-index="1"]')?.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    return {version:AryaChartEngine.version,gaugeText:[...gauge.querySelectorAll('text')].map(x=>x.textContent),gaugePaths:gauge.querySelectorAll('path').length,donutSlices:donut.querySelectorAll('[data-chart-index]').length,linePoints:line.querySelectorAll('[data-chart-index]').length,selected};
  });
  assert.equal(chartResults.version,'1.4.2','Shared chart engine version mismatch');
  assert.ok(chartResults.gaugePaths>=5&&chartResults.gaugeText.includes('E')&&chartResults.gaugeText.includes('F'),'Reference fuel gauge did not render');
  assert.equal(chartResults.donutSlices,2,'Donut chart must render each category as a selectable slice');
  assert.equal(chartResults.linePoints,2,'Line chart must render each data point');
  assert.equal(chartResults.selected,1,'Chart selection callback must return the clicked data index');
  const chartSettingsResults = await page.evaluate(() => {
    const buttons = document.querySelectorAll('.arya-chart-settings-trigger').length;
    const donut = document.getElementById('chartDonut');
    const trigger = donut?.querySelector(':scope > .arya-chart-settings-trigger');
    trigger?.click();
    const dialog = document.getElementById('aryaChartSettingsDialog');
    const title = dialog?.querySelector('[data-chart-setting="title"]');
    const typeSelect = dialog?.querySelector('[data-chart-setting="type"]');
    const themeCheckbox = dialog?.querySelector('[data-chart-setting="themeAware"]');
    const gradientCheckbox = dialog?.querySelector('[data-chart-setting="gradient"]');
    const modernControls = {
      text: title?.getAttribute('data-arya-modern'),
      color: dialog?.querySelector('[data-chart-setting="c0"]')?.getAttribute('data-arya-modern'),
      combo: typeSelect?.getAttribute('data-arya-modern'),
      comboValue: typeSelect?.closest('.arya-modern-combo')?.querySelector('.arya-combo-input')?.value,
      selectedType: typeSelect?.selectedOptions?.[0]?.textContent,
      checkbox: themeCheckbox?.getAttribute('data-arya-modern'),
      checkboxAria: themeCheckbox?.getAttribute('aria-checked'),
      gradient: gradientCheckbox?.getAttribute('data-arya-modern'),
      gradientAria: gradientCheckbox?.getAttribute('aria-checked')
    };
    if (title) {
      title.value = 'نمودار شخصی‌سازی‌شده';
      title.dispatchEvent(new Event('input', { bubbles: true }));
      dialog.querySelector('[data-chart-save]')?.click();
    }
    const key = donut.id || donut.dataset.aryaChartId;
    const saved = JSON.parse(localStorage.getItem('arya.chart.settings.charts.v1') || '{}');
    const result = { buttons, dialogOpen: !!dialog?.open, savedTitle: saved[key]?.title, savedFont: saved[key]?.font, modernControls };
    dialog?.close();
    return result;
  });
  assert.equal(chartSettingsResults.buttons,3,'Every shared chart instance must expose a settings button.');
  assert.equal(chartSettingsResults.dialogOpen,true,'Chart settings must open in the shared customization dialog.');
  assert.deepEqual(chartSettingsResults.modernControls,{text:'text',color:'text',combo:'combo',comboValue:chartSettingsResults.modernControls.selectedType,selectedType:chartSettingsResults.modernControls.selectedType,checkbox:'checkbox',checkboxAria:'false',gradient:'checkbox',gradientAria:'true'},'Chart settings must use the shared Modern Controls modules and synchronize saved values.');
  assert.equal(chartSettingsResults.savedTitle,'نمودار شخصی‌سازی‌شده','Per-chart title customization must persist for that chart: ' + JSON.stringify(chartSettingsResults));
  assert.equal(typeof chartSettingsResults.savedFont,'number','Per-chart typography settings must be persisted.');

  const chartLifecycle = await page.evaluate(() => {
    const target=document.createElement('div');target.id='chartLifecycle';document.body.appendChild(target);
    const memory=new Map();
    AryaChartEngine.configure({storage:{getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)}});
    AryaChartEngine.init(target,{type:'bar',title:'چرخه نمودار',width:320,height:200,legend:'none'},{names:['سری'],labels:['الف'],series:[[10]]});
    const initial=AryaChartEngine.get(target);
    const isolated=AryaChartEngine.get(target);isolated.options.title='نباید ذخیره شود';
    const cloneIsolated=AryaChartEngine.get(target).options.title==='چرخه نمودار';
    AryaChartEngine.set(target,{title:'عنوان به‌روزشده'});
    const afterSet=AryaChartEngine.get(target);
    AryaChartEngine.updateData(target,{names:['سری'],labels:['الف','ب'],series:[[15,25]]});
    const afterData=AryaChartEngine.get(target);
    AryaChartEngine.resize(target,360,240);
    const afterResize=target.querySelector('svg')?.getAttribute('viewBox');
    const destroyed=AryaChartEngine.destroy(target);
    const afterDestroy=AryaChartEngine.get(target);
    AryaChartEngine.configure({storage:null,controls:null});
    return {initialTitle:initial.options.title,cloneIsolated,afterSet:afterSet.options.title,dataLabels:afterData.data.labels,afterResize,destroyed,afterDestroy,children:target.children.length};
  });
  assert.equal(chartLifecycle.initialTitle,'چرخه نمودار','Chart init must preserve initial options.');
  assert.equal(chartLifecycle.cloneIsolated,true,'Chart get must return isolated option snapshots.');
  assert.equal(chartLifecycle.afterSet,'عنوان به‌روزشده','Chart set must update options.');
  assert.deepEqual(chartLifecycle.dataLabels,['الف','ب'],'Chart updateData must replace chart data.');
  assert.equal(chartLifecycle.afterResize,'0 0 360 240','Chart resize must rerender using the requested dimensions.');
  assert.equal(chartLifecycle.destroyed,true,'Chart destroy must release a registered instance.');
  assert.equal(chartLifecycle.afterDestroy,null,'Destroyed chart instances must no longer be readable.');
  assert.equal(chartLifecycle.children,0,'Chart destroy must remove rendered SVG and settings controls.');

  const chartCoverage = await page.evaluate(() => {
    const types=['bar','stacked','hbar','line','area','scatter','pie','donut','radar','gauge'];
    const data={names:['سری اول','سری دوم'],labels:['الف','ب','ج'],series:[[10,20,30],[3,6,9]]};
    const rendered=types.map(type=>{
      const host=document.createElement('div');document.body.appendChild(host);
      const svg=AryaChartEngine.init(host,{type,width:320,height:220,legend:'none'},data);
      const result={type,rendered:!!svg&&svg.tagName.toLowerCase()==='svg',invalidNumber:/NaN|Infinity/.test(svg?.outerHTML||'')};
      AryaChartEngine.destroy(host);return result;
    });
    const hostile=document.createElement('div');document.body.appendChild(hostile);
    const svg=AryaChartEngine.render(hostile,{type:'bar',title:'<img src=x onerror=alert(1)>',c0:'#123456" onload="alert(1)',bg:'#ffffff" onload="alert(1)'},{names:['<script>'],labels:['<img src=x>'],series:[[Infinity,NaN]]});
    const hostileResult={svg:!!svg,script:!!hostile.querySelector('script'),image:!!hostile.querySelector('img'),eventAttribute:!!hostile.querySelector('[onload],[onerror]'),invalidNumber:/NaN|Infinity/.test(svg?.outerHTML||'')};
    AryaChartEngine.destroy(hostile);
    return {rendered,hostileResult};
  });
  assert.deepEqual(chartCoverage.rendered.map(x=>x.type),['bar','stacked','hbar','line','area','scatter','pie','donut','radar','gauge'],'All ten chart types must be covered.');
  assert.ok(chartCoverage.rendered.every(x=>x.rendered&&!x.invalidNumber),'Every chart type must render finite SVG geometry: '+JSON.stringify(chartCoverage.rendered));
  assert.deepEqual(chartCoverage.hostileResult,{svg:true,script:false,image:false,eventAttribute:false,invalidNumber:false},'Chart options and labels must be sanitized before SVG rendering.');

  // وضعیت: C3؛ هم‌پوشانی دکمه پاک‌کردن و ورودی در همه صفحات و پنجره‌ها، دو جهت نوشتار و دو عرض viewport آزمون می‌شود.
  mkdirSync('artifacts/modern-controls', { recursive: true });
  await page.evaluate(pageIds => {
    const makeField = (id, dir, type, value) => {
      const host = document.createElement('div');
      host.className = 'arya-modern-field has-value';
      host.dir = dir;
      host.innerHTML = '<input data-arya-modern="text" type="' + type + '" value="' + value + '"><button type="button" class="arya-clear" aria-label="پاک کردن">×</button>';
      return host;
    };
    for (const [index, pageId] of pageIds.entries()) {
      const section = document.createElement('section');
      section.className = 'page';
      section.id = pageId;
      section.style.cssText = 'display:block;padding:12px;margin:8px;border:1px solid #888';
      section.innerHTML = '<h3>' + pageId + '</h3>';
      section.append(makeField('number-' + index, 'ltr', 'number', '123456.78'), makeField('hex-' + index, 'ltr', 'text', '#2563eb'), makeField('rtl-' + index, 'rtl', 'text', 'مقدار آزمایشی'));
      document.body.append(section);
    }
    for (let p = 1; p <= 2; p++) {
      const modal = document.createElement('dialog');
      modal.id = 'clear-layout-modal-' + p;
      modal.open = true;
      modal.style.cssText = 'display:block;position:relative;margin:8px;max-width:95%;padding:12px';
      modal.innerHTML = '<h3>Modal ' + p + '</h3>';
      modal.append(makeField('modal-number-' + p, 'ltr', 'number', '98765'), makeField('modal-hex-' + p, 'ltr', 'text', '#563eb1'), makeField('modal-rtl-' + p, 'rtl', 'text', 'آزمون راست‌چین'));
      document.body.append(modal);
    }
  }, applicationPageIds);
  const baselineStyle = await page.addStyleTag({ content: '.arya-modern-field .arya-clear{position:absolute!important;left:5px!important;top:50%!important;transform:translateY(-50%)!important;display:grid!important;z-index:2!important}.arya-modern-field input:not([type=checkbox]):not([type=radio]){padding-left:34px!important}' });
  await page.setViewportSize({ width: 390, height: 980 });
  await page.screenshot({ path: 'artifacts/modern-controls/clear-before-390.png', fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width: 1280, height: 980 });
  await page.screenshot({ path: 'artifacts/modern-controls/clear-before-1280.png', fullPage: true, animations: 'disabled' });
  await baselineStyle.evaluate(el => el.remove());
  async function verifyClearGeometry(width, direction) {
    await page.setViewportSize({ width, height: 1100 });
    await page.evaluate(dir => { document.documentElement.dir = dir; }, direction);
    const geometry = await page.evaluate(() => [...document.querySelectorAll('.arya-modern-field')].filter(host => {
      const style = getComputedStyle(host);
      return style.display !== 'none' && host.getClientRects().length > 0;
    }).flatMap(host => [...host.querySelectorAll('.arya-clear')].map(clear => {
      const input = host.querySelector('input:not([type=checkbox]):not([type=radio]),textarea');
      if (!input) return { error: 'clear control has no paired input', host: host.outerHTML };
      const a = input.getBoundingClientRect(), b = clear.getBoundingClientRect(), s = getComputedStyle(clear);
      const visible = s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0;
      const intersects = visible && Math.min(a.right,b.right) > Math.max(a.left,b.left) && Math.min(a.bottom,b.bottom) > Math.max(a.top,b.top);
      return { visible, intersects, position:s.position, flex:s.flex, input:{x:a.x,y:a.y,width:a.width,height:a.height}, clear:{x:b.x,y:b.y,width:b.width,height:b.height}, host:host.id||host.closest('section,dialog')?.id||host.className };
    })).filter(x => x.visible));
    assert.ok(geometry.length >= (applicationPageIds.length + 2) * 3, 'Expected visible clear buttons across every application page and modal; got ' + geometry.length);
    for (const item of geometry) {
      assert.equal(item.intersects, false, 'Clear button overlaps its paired input at ' + width + 'px / ' + direction + ': ' + JSON.stringify(item));
      assert.equal(item.position, 'static', 'Clear button must remain a static flex item: ' + JSON.stringify(item));
    }
    return geometry.length;
  }
  await verifyClearGeometry(390, 'ltr');
  await page.screenshot({ path: 'artifacts/modern-controls/clear-after-390-ltr.png', fullPage: true, animations: 'disabled' });
  await verifyClearGeometry(390, 'rtl');
  await page.screenshot({ path: 'artifacts/modern-controls/clear-after-390-rtl.png', fullPage: true, animations: 'disabled' });
  await verifyClearGeometry(1280, 'ltr');
  await page.screenshot({ path: 'artifacts/modern-controls/clear-after-1280-ltr.png', fullPage: true, animations: 'disabled' });
  await verifyClearGeometry(1280, 'rtl');
  await page.screenshot({ path: 'artifacts/modern-controls/clear-after-1280-rtl.png', fullPage: true, animations: 'disabled' });
  // Include the real chart-settings modal and its Modern Controls-enhanced fields in the same geometry audit.
  await page.evaluate(() => document.querySelector('#chartDonut > .arya-chart-settings-trigger')?.click());
  await page.locator('#aryaChartSettingsDialog[open]').waitFor();
  // وضعیت: C2؛ آزمون رگرسیون موبایل ۳۹۰×۸۴۴؛ تمام دکمه‌های footer داخل viewport می‌مانند و فقط بدنه تنظیمات اسکرول می‌شود.
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileDialogLayout = await page.evaluate(() => {
    const dialog=document.querySelector('#aryaChartSettingsDialog');
    const body=dialog?.querySelector('.arya-chart-settings-body');
    const footer=dialog?.querySelector('.arya-chart-settings-footer');
    const d=dialog.getBoundingClientRect(),f=footer.getBoundingClientRect();
    const buttons=[...footer.querySelectorAll('button')].map(button=>{const r=button.getBoundingClientRect();return {text:button.textContent.trim(),top:r.top,bottom:r.bottom,height:r.height}});
    return {viewport:{width:innerWidth,height:innerHeight},dialog:{top:d.top,bottom:d.bottom,height:d.height},footer:{top:f.top,bottom:f.bottom,height:f.height},buttons,body:{clientHeight:body.clientHeight,scrollHeight:body.scrollHeight,overflowY:getComputedStyle(body).overflowY,minHeight:getComputedStyle(body).minHeight,flex:getComputedStyle(body).flex}};
  });
  assert.ok(mobileDialogLayout.dialog.top>=0&&mobileDialogLayout.dialog.bottom<=844,'Chart settings dialog must fit within the 390×844 viewport: '+JSON.stringify(mobileDialogLayout));
  assert.ok(mobileDialogLayout.footer.top>=0&&mobileDialogLayout.footer.bottom<=844,'Chart settings footer must remain fully visible: '+JSON.stringify(mobileDialogLayout));
  assert.ok(mobileDialogLayout.buttons.length>=4&&mobileDialogLayout.buttons.every(button=>button.top>=0&&button.bottom<=844&&button.height>0),'Every chart settings footer button must be fully inside the viewport: '+JSON.stringify(mobileDialogLayout));
  assert.equal(mobileDialogLayout.body.minHeight,'0px','Chart settings body must allow flex shrinking.');
  assert.ok(['auto','scroll'].includes(mobileDialogLayout.body.overflowY)&&mobileDialogLayout.body.scrollHeight>mobileDialogLayout.body.clientHeight,'Chart settings body must scroll independently of its visible footer: '+JSON.stringify(mobileDialogLayout));
  await page.screenshot({path:'artifacts/modern-controls/chart-settings-mobile-390x844.png',fullPage:true,animations:'disabled'});
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 1100 });
    for (const direction of ['ltr', 'rtl']) {
      await page.evaluate(dir => { document.documentElement.dir = dir; }, direction);
      const chartModalGeometry = await page.evaluate(() => [...document.querySelectorAll('#aryaChartSettingsDialog .arya-modern-field .arya-clear')].filter(el => getComputedStyle(el).display !== 'none').map(clear => {
        const input = clear.parentElement.querySelector('input:not([type=checkbox]):not([type=radio]),textarea');
        const a=input.getBoundingClientRect(),b=clear.getBoundingClientRect(),s=getComputedStyle(clear);
        return { intersects:Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top),position:s.position,width:b.width };
      }));
      for (const item of chartModalGeometry) {
        assert.equal(item.intersects,false,'Chart settings clear button overlaps its input: '+JSON.stringify({width,direction,item}));
        assert.equal(item.position,'static','Chart settings clear button must be a static flex item.');
      }
      assert.ok(chartModalGeometry.length>0,'Chart settings modal must expose enhanced text controls with clear buttons.');
    }
  }
  await page.screenshot({ path: 'artifacts/modern-controls/clear-after-chart-settings.png', fullPage: true, animations: 'disabled' });
  await page.locator('#aryaChartSettingsDialog').evaluate(el => el.close());


  // The actual enhanced ComboBox must filter only its visible rows and preserve selection.
  const combo = page.locator('#comboPella').locator('xpath=..').locator('.arya-combo-input');
  await combo.click();
  await page.waitForFunction(() => document.querySelectorAll('#comboPella option').length === 2);
  await page.locator('#comboPella').evaluate(el => { el.value = 'پله یک'; el.dispatchEvent(new Event('change', { bubbles: true })); });
  const comboCount = await page.locator('#comboPella option').count();
  await combo.fill('متن-بدون-نتیجه');
  await combo.press('Escape');
  assert.equal(await page.locator('#comboPella').inputValue(), 'پله یک', 'ComboBox Escape/search must preserve selected native value');
  assert.equal(await page.locator('#comboPella option').count(), comboCount, 'ComboBox search must not replace native options');

  const comboHost = page.locator('#comboPella').locator('xpath=..');
  await combo.fill('پله تازه');
  await comboHost.locator('.arya-control-add').click();
  await page.waitForFunction(() => window.__calls.some(x => x.method === 'POST' && x.url === '/api/pellas' && x.body?.name === 'پله تازه'));
  await comboHost.locator('.arya-clear').click();
  assert.equal(await page.locator('#comboPella').inputValue(), '', 'ComboBox clear action must clear the backing selection');
  assert.equal(await page.locator('#comboPella').evaluate(el => el.parentElement.nextElementSibling.textContent), 'انتخاب این مورد الزامی است', 'ComboBox must show its inline required message');


  // The actual enhanced ListBox must retain every option and every selected value while filtering.
  const list = page.locator('#listFuel');
  const listHost = list.locator('xpath=..');
  assert.equal(await list.evaluate(el => el.parentElement.nextElementSibling.textContent), 'حداقل یک مورد انتخاب کنید', 'ListBox must show its inline required message');
  await listHost.locator('.arya-listbox-search').waitFor();
  await list.evaluate(el => { el.options[1].selected = true; el.dispatchEvent(new Event('change', { bubbles: true })); });
  assert.equal(await list.evaluate(el => el.parentElement.nextElementSibling.textContent), '', 'ListBox inline required message must clear after selection');
  const listCount = await list.locator('option').count();
  await listHost.locator('.arya-listbox-search').fill('سوخت یک');
  await page.waitForFunction(() => document.querySelector('#listFuel')?.parentElement?.querySelectorAll('.arya-listbox-row').length === 1);
  assert.equal(await list.locator('option').count(), listCount, 'ListBox search must not remove native options');
  assert.deepEqual(await list.evaluate(el => [...el.selectedOptions].map(x => x.value)), ['F2'], 'ListBox must preserve the original native option value when the provider uses a different value.');
  assert.equal(await list.locator('option[value="F2"]').textContent(), 'سوخت دو', 'Provider metadata must map to the native option without replacing its value.');
  assert.equal(await list.locator('option[value="سوخت دو"]').count(), 0, 'ListBox must not append a duplicate provider option for an existing native label.');
  assert.equal(await listHost.locator('.arya-listbox-row').count(), 1, 'ListBox must filter rendered rows only');

  await listHost.locator('.arya-listbox-search').fill('سوخت تازه');
  await listHost.locator('.arya-control-add').click();
  await page.waitForFunction(() => window.__calls.some(x => x.method === 'POST' && x.url === '/api/fuel/types' && x.body?.name === 'سوخت تازه'));
  await listHost.locator('.arya-listbox-search').fill('سوخت تازه');
  await listHost.locator('.arya-clear').click();
  assert.equal(await listHost.locator('.arya-listbox-search').inputValue(), '', 'ListBox clear action must clear its search field');

  // Native browser time and number chrome must be replaced by the custom TextBox modules.
  const time = page.locator('#modernTime');
  assert.equal(await time.getAttribute('type'), 'text', 'Time input must not expose the native browser picker');
  assert.equal(await time.getAttribute('placeholder'), 'ساعت:دقیقه:ثانیه', 'Time input must show the full HH:MM:SS placeholder');
  await time.click();
  await time.press('Control+A');
  await time.pressSequentially('010000');
  assert.equal(await time.inputValue(), '010000', 'Six-digit quick time entry must remain intact while typing');
  await time.press('Tab');
  assert.equal(await time.inputValue(), '01:00:00', 'Six-digit quick time entry must commit as HH:MM:SS');
  await time.click();
  await time.press('Control+A');
  await time.pressSequentially('08:30');
  await time.press('Tab');
  assert.equal(await time.evaluate(el => el.parentElement.classList.contains('arya-modern-field')), true, 'Time must use the modern TextBox shell');
  const timeSlots = await time.evaluate(el => {
    const field = el.parentElement, input = el.getBoundingClientRect();
    const clear = field.querySelector('.arya-clear').getBoundingClientRect();
    const trigger = field.querySelector('.arya-time-trigger').getBoundingClientRect();
    return { clearRight: clear.right, inputLeft: input.left, inputRight: input.right, triggerLeft: trigger.left };
  });
  assert.ok(timeSlots.clearRight <= timeSlots.inputLeft + 1,
    'Time clear button must remain on the left without overlapping digits: ' + JSON.stringify(timeSlots));
  assert.ok(timeSlots.inputRight <= timeSlots.triggerLeft + 1,
    'Time picker trigger must remain on the right without overlapping digits: ' + JSON.stringify(timeSlots));
  await page.locator('.arya-time-trigger').click();
  const timePanelLayout = await page.evaluate(() => {
    const panel = document.querySelector('.arya-time-panel');
    const columns = [...panel.querySelectorAll('.arya-time-column')];
    return { direction: getComputedStyle(panel).direction,
      labels: columns.map(col => col.querySelector('.arya-time-label')?.textContent),
      x: columns.map(col => col.getBoundingClientRect().left) };
  });
  assert.equal(timePanelLayout.direction, 'ltr', 'Time picker panel must force LTR direction');
  assert.deepEqual(timePanelLayout.labels, ['ساعت','دقیقه','ثانیه'], 'Time picker must show all three Persian column labels');
  assert.ok(timePanelLayout.x[0] < timePanelLayout.x[1] && timePanelLayout.x[1] < timePanelLayout.x[2],
    'Time columns must be ordered left-to-right HH, MM, SS: ' + JSON.stringify(timePanelLayout));
  assert.equal(await page.locator('.arya-time-panel select').count(), 0, 'Time picker must not contain native select controls');
  await page.locator('.arya-time-panel .arya-time-column:first-child .arya-time-step').first().click();
  await page.locator('.arya-time-panel .arya-time-accept').click();
  assert.equal(await time.inputValue(), '09:30:00', 'Time spinner must update the bound field');
  await time.click();
  await time.press('Control+A');
  await time.pressSequentially('13:45:27');
  await time.press('Tab');
  assert.equal(await time.inputValue(), '13:45:27', 'Time control must retain non-zero seconds after commit');
  await time.locator('xpath=..').locator('.arya-clear').click();
  assert.equal(await time.evaluate(el => el.parentElement.parentElement.nextElementSibling.textContent), 'این فیلد الزامی است', 'Time TextBox must show its inline required message');

  const amount = page.locator('#modernAmount');
  assert.equal(await amount.getAttribute('type'), 'text', 'Number input must not expose native number spinners');
  assert.equal(await amount.evaluate(el => el.parentElement.classList.contains('arya-modern-field')), true, 'Number input must use the modern TextBox shell');
  await amount.fill('-1');
  await amount.evaluate(el => el.blur());
  assert.equal(await amount.getAttribute('aria-invalid'), 'true', 'Modern numeric TextBox must enforce its minimum');
  assert.equal(await amount.evaluate(el => el.parentElement.nextElementSibling.textContent), 'مقدار کمتر از حداقل مجاز است', 'Numeric TextBox must show its inline minimum message');
  await amount.fill('101');
  await amount.evaluate(el => el.blur());
  assert.equal(await amount.getAttribute('aria-invalid'), 'true', 'Modern numeric TextBox must enforce its maximum');
  await amount.fill('50.251');
  await amount.evaluate(el => el.blur());
  assert.equal(await amount.getAttribute('aria-invalid'), 'true', 'Modern numeric TextBox must enforce its step');
  await amount.fill('50.25');
  await amount.evaluate(el => el.blur());
  assert.equal(await amount.getAttribute('aria-invalid'), 'false', 'Modern numeric TextBox must accept valid decimals');

  const dateCases = [
    ['modernDate', '1', '1405/10/01', '2026-12-22'],
    ['recordFromDisplay', '۱', '1405/10/01', '2026-12-22'],
    ['recordToDisplay', '1.1', '1405/01/01', '2026-03-21'],
    ['hourFromDisplay', '1/1', '1405/01/01', '2026-03-21'],
    ['hourToDisplay', '1/1/05', '1405/01/01', '2026-03-21'],
    ['modalDate', '15/7', '1405/07/15', '2026-10-07'],
    ['modalDate', '14050710', '1405/07/10', '2026-10-02'],
    ['modernDate', '30/12/03', '1403/12/30', '2025-03-20'],
    ['modernDate', '30/12/04', null, null],
    ['modernDate', '31/7', null, null]
  ];
  for (const [id, typed, expectedDisplay, expectedIso] of dateCases) {
    const field = page.locator('#' + id);
    const hidden = page.locator('[data-date-value="' + id + '"]');
    const beforeIso = await hidden.inputValue();
    const beforeChanges = Number(await hidden.getAttribute('data-change-count') || 0);
    await field.click();
    await field.press('Control+A');
    await field.pressSequentially(typed);
    assert.equal(await field.inputValue(), typed, id + ' must preserve typed text until commit: ' + typed);
    assert.equal(await hidden.inputValue(), beforeIso, id + ' must not update hidden ISO while typing: ' + typed);
    await field.press('Tab');
    if (expectedDisplay) {
      assert.equal(await field.inputValue(), expectedDisplay, id + ' committed display mismatch for ' + typed);
      assert.equal(await hidden.inputValue(), expectedIso, id + ' committed ISO mismatch for ' + typed);
      assert.equal(Number(await hidden.getAttribute('data-change-count') || 0), beforeChanges + (beforeIso === expectedIso ? 0 : 1), id + ' must dispatch one hidden change for ' + typed);
    } else {
      assert.equal(await field.inputValue(), typed, id + ' must keep invalid typed text: ' + typed);
      assert.equal(await hidden.inputValue(), beforeIso, id + ' must preserve prior ISO for invalid ' + typed);
      assert.equal(Number(await hidden.getAttribute('data-change-count') || 0), beforeChanges, id + ' must not dispatch change for invalid ' + typed);
    }
  }

  const clearAudit = await page.evaluate(() => {
    const ids = ['#modernDate','#modernTime','#modernAmount','#modalText','#comboLongLabel','#listFuel'];
    return ids.map(id => {
      const control = document.querySelector(id);
      const host = control.closest('.date-control,.arya-modern-time,.arya-modern-field,.arya-modern-combo,.arya-modern-listbox');
      const clear = host?.querySelector('.arya-clear');
      const visual = control.tagName === 'SELECT'
        ? host.querySelector(control.multiple ? '.arya-listbox-search' : '.arya-combo-input')
        : control;
      if (!clear || !visual) return { id, missing: true };
      const style = getComputedStyle(clear), inputStyle = getComputedStyle(visual);
      const a = visual.getBoundingClientRect(), b = clear.getBoundingClientRect();
      const overlap = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      return { id, fontSize: style.fontSize, fontWeight: style.fontWeight, width: style.width, height: style.height,
        overlap, paddingLeft: inputStyle.paddingLeft, paddingRight: inputStyle.paddingRight,
        placement: clear.dataset.aryaClearPlacement || 'inline' };
    });
  });
  assert.equal(clearAudit.every(x => !x.missing), true, 'Every control family and modal must use the shared clear button: ' + JSON.stringify(clearAudit));
  const clearGeometry = clearAudit.map(({fontSize,fontWeight,width,height}) => [fontSize,fontWeight,width,height]);
  assert.equal(clearGeometry.every(x => JSON.stringify(x) === JSON.stringify(clearGeometry[0])), true,
    'All shared clear buttons must have identical font size/weight/width/height: ' + JSON.stringify(clearAudit));
  assert.equal(clearAudit.filter(x => x.id !== '#modernDate').every(x => !x.overlap), true,
    'Inline clear buttons must never overlap their value text: ' + JSON.stringify(clearAudit));
  assert.ok(Number.parseFloat(clearAudit.find(x => x.id === '#modernDate').paddingLeft) >= 35,
    'Date clear button must not overlap typed value text: ' + JSON.stringify(clearAudit));
  await page.locator('#testModal').evaluate(el => { el.hidden = true; });
  const date = page.locator('#modernDate');
  assert.equal(await date.locator('xpath=..').locator('.arya-clear').count(), 1, 'Jalali date TextBox must expose the custom clear action');
  await date.locator('xpath=..').locator('.arya-clear').click();
  assert.equal(await date.inputValue(), '', 'Date clear action must clear the visible Jalali date');
  assert.equal(await date.evaluate(el => el.parentElement.nextElementSibling.textContent), 'تاریخ الزامی است', 'Jalali date TextBox must show its inline required message');
  assert.equal(await page.locator('[data-date-value="modernDate"]').inputValue(), '', 'Date clear action must clear the submitted ISO value');

  const runManager = (method, ...args) => page.evaluate(({ method, args }) => window.__runManager(method, ...args), { method, args });
  const keys = [
    ['pellas', { id: 11, name: 'پله یک', value: 'پله یک' }, '/api/pellas'],
    ['base-categories-id', { id: 22, name: 'دسته یک', value: 22 }, '/api/base-categories'],
    ['base-categories-name', { id: 22, name: 'دسته یک', value: 'دسته یک' }, '/api/base-categories'],
    ['base-mappings', { id: 33, cargoType: 'کلینکر', pella: 'پله یک', value: 33 }, '/api/base-mappings'],
    ['fuel-types', { id: 44, name: 'سوخت یک', value: 'سوخت یک' }, '/api/fuel/types/manage'],
    ['devices', { id: 55, code: 'D-55', name: 'لودر', isActive: false, canDelete: true, value: 'D-55' }, '/api/devices'],
    ['devices-all', { id: 55, code: 'D-55', name: 'لودر', isActive: false, canDelete: true, value: 'D-55' }, '/api/devices'],
    ['contractors', { id: 66, name: 'پیمانکار', isActive: false, canDelete: true, value: 66 }, '/api/contractors']
  ];

  for (const [key, item, getUrl] of keys) {
    const before = await page.evaluate(() => window.__calls.length);
    await runManager('load', key);
    const loaded = await page.evaluate(index => window.__calls[index], before);
    assert.deepEqual([loaded.method, loaded.url], ['GET', getUrl], key + ' must load the complete list from its API');

    const start = await page.evaluate(() => window.__calls.length);
    await runManager('add', key);
    if (['pellas','base-categories-id','base-categories-name','fuel-types'].includes(key)) {
      const call = await page.evaluate(index => window.__calls[index], start);
      const route = key === 'pellas' ? '/api/pellas' : key.startsWith('base-categories') ? '/api/base-categories' : '/api/fuel/types';
      assert.deepEqual([call.method, call.url, call.body], ['POST', route, { name: 'نام جدید' }], key + ' add request mismatch');
    } else {
      const delegated = await page.evaluate(() => window.__delegations.at(-1));
      assert.equal(delegated[0], 'quickAdd', key + ' add must delegate to the existing form');
    }

    const editStart = await page.evaluate(() => window.__calls.length);
    await runManager('edit', key, item);
    if (['pellas','base-categories-id','base-categories-name','fuel-types'].includes(key)) {
      const call = await page.evaluate(index => window.__calls[index], editStart);
      const route = key === 'pellas' ? '/api/pellas/11' : key.startsWith('base-categories') ? '/api/base-categories/22' : '/api/fuel/types/44';
      assert.deepEqual([call.method, call.url, call.body], ['PUT', route, { name: 'نام جدید' }], key + ' edit request mismatch');
    } else if (key === 'base-mappings') {
      assert.deepEqual(await page.evaluate(() => window.__delegations.at(-1)), ['assignBaseMapping', 33]);
    } else {
      const expected = key === 'contractors' ? ['editContractor', 66] : ['editDevice', 55];
      assert.deepEqual(await page.evaluate(() => window.__delegations.slice(-2)), key === 'contractors' ? [['go','contractors'], expected] : [['go','devices'], expected]);
    }

    const removeStart = await page.evaluate(() => window.__calls.length);
    await runManager('remove', key, item);
    const removeCall = await page.evaluate(index => window.__calls[index], removeStart);
    if (['pellas','base-categories-id','base-categories-name','fuel-types'].includes(key)) {
      const route = key === 'pellas' ? '/api/pellas/11/status' : key.startsWith('base-categories') ? '/api/base-categories/22/status' : '/api/fuel/types/44/status';
      assert.deepEqual([removeCall.method, removeCall.url, removeCall.body], ['PUT', route, { isActive: false }], key + ' deactivate request mismatch');
    } else {
      const route = key === 'base-mappings' ? '/api/base-mappings/33' : key === 'contractors' ? '/api/contractors/66' : '/api/devices/55';
      assert.deepEqual([removeCall.method, removeCall.url], ['DELETE', route], key + ' delete request mismatch');
    }

    if (key !== 'base-mappings') {
      const restoreStart = await page.evaluate(() => window.__calls.length);
      await runManager('restore', key, item);
      const restoreCall = await page.evaluate(index => window.__calls[index], restoreStart);
      if (key === 'contractors') {
        assert.deepEqual([restoreCall.method, restoreCall.url, restoreCall.body], ['PUT', '/api/contractors/66/status', { isActive: true }], 'contractor restore request mismatch');
      } else {
        const route = key === 'pellas' ? '/api/pellas/11/status'
          : key.startsWith('base-categories') ? '/api/base-categories/22/status'
          : key === 'fuel-types' ? '/api/fuel/types/44/status'
          : '/api/devices/55/status';
        assert.deepEqual([restoreCall.method, restoreCall.url, restoreCall.body], ['PUT', route, { isActive: true }], key + ' restore request mismatch');
      }
    }
  }

  assert.deepEqual(errors, [], 'Browser page must have zero pageerror events');
  console.log('PASS modern controls regression: combo/listbox selection, full-list loading, and CRUD/restore HTTP contracts for every managed key.');
} finally {
  await browser.close();
}
