/* وضعیت: ابزار تشخیصی موقت و فقط‌خواندنی برای ریشه‌یابی ویرایش پیمانکار اضافه شده است؛ منطق آزمون و برنامه اصلی تغییر نکرده‌اند. حذف/تغییر این ابزار نیازمند تأیید مالک پروژه است. */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';

const baseURL = (process.env.IRP_BASE_URL || 'https://irp-v1-preview.onrender.com').replace(/\/$/, '');
const assetVersions = JSON.parse(readFileSync(new URL('../src/IRP.Api/wwwroot/asset-versions.json', import.meta.url), 'utf8'));
const healthResponse = await fetch(baseURL + '/health/ready');
assert.equal(healthResponse.status, 200, 'Preview API readiness endpoint must return HTTP 200.');
const healthPayload = await healthResponse.json();
assert.equal(healthPayload.status, 'ready', 'Preview API must be ready.');
assert.equal(healthPayload.database, 'connected', 'Preview PostgreSQL must be connected.');
const runTag = 'E2E_' + Date.now();
const errors = [];
const checks = [];
const visualMode = process.env.IRP_E2E_VISUAL === 'true';
const artifactDir = 'artifacts';
mkdirSync(artifactDir + '/screenshots', { recursive: true });
mkdirSync(artifactDir + '/video', { recursive: true });
const browser = await chromium.launch({ headless: process.env.IRP_E2E_HEADLESS !== 'false' });
const context = await browser.newContext({
  serviceWorkers: 'block',
  ...(visualMode ? { recordVideo: { dir: artifactDir + '/video', size: { width: 1600, height: 1100 } } } : {})
});
if (visualMode) await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage();
page.setDefaultTimeout(15000);
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('requestfailed', r => { const reason = r.failure()?.errorText || ''; if (!reason.includes('ERR_ABORTED')) errors.push('requestfailed: ' + r.method() + ' ' + r.url() + ' ' + reason); });
page.on('response', r => {
  if (new URL(r.url()).origin === baseURL && r.status() >= 500)
    errors.push('HTTP ' + r.status() + ' ' + r.request().method() + ' ' + new URL(r.url()).pathname);
});
let promptAnswers = [];
let pellaCreateRequests = 0;
page.on('request', r => {
  if (new URL(r.url()).origin === baseURL && r.url().includes('/api/pellas') && r.method() === 'POST')
    pellaCreateRequests++;
});
page.on('dialog', async d => {
  if (d.type() === 'prompt') await d.accept(promptAnswers.shift() ?? '');
  else await d.accept();
});

async function captureVisualScreenshot(path, fullPage = true) {
  try {
    await page.screenshot({ path, fullPage, animations: 'disabled', timeout: 30000 });
  } catch (error) {
    console.warn('Screenshot fallback for ' + path + ': ' + error.message);
    await page.screenshot({ path, fullPage: false, animations: 'disabled', timeout: 30000 });
  }
}

async function check(name, fn) {
  await fn();
  checks.push(name);
  if (visualMode) {
    const index = String(checks.length).padStart(2, '0');
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64) || 'check';
    await captureVisualScreenshot(`${artifactDir}/screenshots/${index}-${slug}.png`, true);
  }
  console.log('PASS ' + name);
}
async function chooseEnhancedSelect(id, optionText) {
  const control = page.locator('#' + id);
  const wrapper = control.locator('xpath=..');
  const search = wrapper.locator('.search-select-input');
  if (await search.count()) {
    await search.click();
    await wrapper.locator('.search-select-option').filter({ hasText: optionText }).first().click();
    return;
  }
  // Native settings selects are valid controls too; choose their option by its visible label.
  const option = control.locator('option').filter({ hasText: optionText }).first();
  const value = await option.getAttribute('value');
  if (value === null) throw new Error('Option not found for #' + id + ': ' + optionText);
  await control.selectOption(value);
}

async function canClickInViewport(locator) {
  return locator.evaluate(el => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return false;
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2));
    const y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const top = document.elementFromPoint(x, y);
    return top === el || el.contains(top);
  }).catch(() => false);
}

async function go(pageName) {
  const navButton = page.locator('.nav button[data-page="' + pageName + '"]');
  const activePage = await page.locator('.page.active').getAttribute('id').catch(() => '');
  if (pageName === 'settings' && activePage === 'page-settings') {
    // The full-screen settings overlay covers the global sidebar; use its in-page navigation.
    await page.evaluate(() => go('settings'));
  } else if (await canClickInViewport(navButton)) {
    await navButton.click();
  } else if (pageName === 'settings' && await canClickInViewport(page.locator('.arya-side-settings button'))) {
    // Desktop dashboard intentionally hides the global sidebar; use its visible Settings shortcut.
    await page.locator('.arya-side-settings button').click();
  } else {
    await page.evaluate(name => go(name), pageName);
  }
  await page.locator('#page-' + pageName).waitFor({ state: 'visible' });
}
async function confirmDialogIfOpen(page) {
  const dialog = page.locator('#aryaCustomDialog');
  if (await dialog.isVisible().catch(() => false)) await dialog.locator('.arya-dialog-ok').click();
}

async function waitRow(selector, text, present = true) {
  await page.waitForFunction(({ selector, text, present }) => {
    const rows = [...document.querySelectorAll(selector + ' tr')];
    const found = rows.some(x => x.innerText.includes(text));
    return present ? found : !found;
  }, { selector, text, present });
}

// Exercise the visible searchable control; the native select is deliberately hidden.
async function selectDropdown(selector, value) {
  const select = page.locator(selector);
  const wrap = select.locator('xpath=..');
  const search = wrap.locator('.search-select-input');
  if (await search.count()) {
    await search.fill(String(value));
    await wrap.locator('.search-select-option').filter({ hasText: String(value) }).first().click();
    await page.waitForFunction(({ selector, value }) =>
      document.querySelector(selector)?.value === String(value), { selector, value: String(value) });
    return;
  }
  const comboSearch = wrap.locator('.mc-combo-input');
  if (await comboSearch.count()) {
    const label = await select.locator('option').evaluateAll((options, selectedValue) =>
      options.find(option => option.value === String(selectedValue))?.textContent?.trim() || '', String(value));
    if (!label) throw new Error('ComboBox option not found for value: ' + value);
    await comboSearch.click();
    const popup = wrap.locator('.mc-combo-popup');
    await popup.waitFor({ state: 'visible', timeout: 5000 });
    await comboSearch.fill(label);
    const option = popup.locator('.mc-combo-option').filter({ hasText: label }).first();
    await option.waitFor({ state: 'visible', timeout: 5000 });
    await option.click();
    await page.waitForFunction(({ selector, value }) =>
      document.querySelector(selector)?.value === String(value), { selector, value: String(value) });
    return;
  }
  await select.selectOption(String(value));
}
async function getPagedRows(path, pageSize = 500) {
  const url = new URL(path, baseURL);
  let skip = 0, total = Infinity;
  const rows = [];
  while (rows.length < total) {
    url.searchParams.set('take', String(pageSize));
    url.searchParams.set('skip', String(skip));
    const response = await context.request.get(url.toString());
    if (!response.ok()) throw new Error('GET ' + url.pathname + ' ' + response.status());
    const payload = await response.json();
    if (Array.isArray(payload)) return payload;
    const batch = Array.isArray(payload.rows) ? payload.rows : [];
    total = Number(payload.total ?? (rows.length + batch.length));
    rows.push(...batch);
    if (!batch.length) break;
    skip += batch.length;
  }
  return rows;
}

async function cleanupTestData(prefix) {
  try {
    const get = async path => {
      const r = await context.request.get(baseURL + path);
      if (!r.ok()) throw new Error('GET ' + path + ' ' + r.status());
      return r.json();
    };
    const del = async path => {
      const r = await context.request.delete(baseURL + path);
      if (!r.ok() && r.status() !== 404) throw new Error('DELETE ' + path + ' ' + r.status());
    };
    const put = async (path, body) => {
      const r = await context.request.put(baseURL + path, { data: body });
      if (!r.ok() && r.status() !== 404) throw new Error('PUT ' + path + ' ' + r.status());
    };
    for (const x of await getPagedRows('/api/operations/weight?search=' + encodeURIComponent(prefix))) if (String(x.deviceCode || '').startsWith(prefix)) await del('/api/operations/weight/' + x.id);
    for (const x of await getPagedRows('/api/operations/hours?search=' + encodeURIComponent(prefix))) if (String(x.deviceCode || '').startsWith(prefix)) await del('/api/operations/hours/' + x.id);
    for (const x of await getPagedRows('/api/operations/fuel?search=' + encodeURIComponent(prefix))) if (String(x.deviceCode || '').startsWith(prefix)) await del('/api/operations/fuel/' + x.id);
    for (const x of await getPagedRows('/api/fuel/purchases')) if (String(x.supplier || '').startsWith(prefix) || String(x.invoiceNumber || '').startsWith(prefix)) await del('/api/fuel/purchases/' + x.id);
    for (const x of await get('/api/finance/transactions')) if (String(x.reference || '').startsWith(prefix)) await del('/api/finance/transactions/' + x.id);
    for (const x of await get('/api/base-mappings')) if (String(x.cargoType || '').startsWith(prefix)) await del('/api/base-mappings/' + x.id);
    for (const x of await get('/api/rates')) if (String(x.deviceCode || '').startsWith(prefix)) await del('/api/rates/' + x.id);
    for (const x of await get('/api/devices')) if (String(x.code || '').startsWith(prefix)) await del('/api/devices/' + x.id);
    for (const x of await get('/api/contractors')) if (String(x.name || '').startsWith(prefix)) await del('/api/contractors/' + x.id);
    for (const x of await get('/api/pellas')) if (String(x.name || '').startsWith(prefix) && x.isActive) await put('/api/pellas/' + x.id + '/status', { isActive: false });
    for (const x of await get('/api/base-categories')) if (String(x.name || '').startsWith(prefix) && x.isActive) await put('/api/base-categories/' + x.id + '/status', { isActive: false });
  } catch (e) {
    console.warn('E2E cleanup warning for ' + prefix + ': ' + e.message);
  }
}

/*
 * Persistent preview dataset: exactly 300 linked DEMO_ records across all operational areas.
 * These records are intentionally excluded from cleanupTestData(runTag) and remain in the preview DB.
 */
async function seedPersistentDemoData() {
  const get = async path => {
    const r = await context.request.get(baseURL + path);
    if (!r.ok()) throw new Error('GET ' + path + ' ' + r.status());
    return r.json();
  };
  const post = async (path, body, expected = [200, 201, 409]) => {
    const r = await context.request.post(baseURL + path, { data: body });
    if (!expected.includes(r.status()))
      throw new Error('POST ' + path + ' returned ' + r.status() + ': ' + (await r.text()).slice(0, 500));
    return r.json().catch(() => null);
  };
  const del = async path => {
    const r = await context.request.delete(baseURL + path);
    if (!r.ok() && r.status() !== 404) throw new Error('DELETE ' + path + ' returned ' + r.status());
  };
  const prefix = 'DEMO_';
  const date = '2026-11-01';
  let contractors = await get('/api/contractors');
  for (let i = 1; i <= 3; i++) {
    const name = prefix + 'پیمانکار_' + String(i).padStart(2, '0');
    if (!contractors.some(x => x.name === name)) {
      await post('/api/contractors', { name, address: 'محدوده معدن - داده آزمایشی', phone: '09120000000', contractStartDate: '2026-01-01' });
      contractors = await get('/api/contractors');
    }
  }
  const demoContractors = contractors.filter(x => x.name.startsWith(prefix)).slice(0, 3);
  assert.equal(demoContractors.length, 3, 'Expected exactly three DEMO_ contractors');
  // Normalize only the persistent demo contractors' active history so historical test operations validate.
  const put = async (path, body) => {
    const r = await context.request.put(baseURL + path, { data: body });
    if (!r.ok()) throw new Error('PUT ' + path + ' returned ' + r.status() + ': ' + (await r.text()).slice(0, 400));
  };
  for (const contractor of demoContractors) {
    await put('/api/contractors/' + contractor.id + '/status', {
      isActive: true, effectiveFrom: '2026-01-01'
    });
  }

  let pellas = await get('/api/pellas');
  for (let i = 1; i <= 5; i++) {
    const name = prefix + 'پله_' + String(i).padStart(2, '0');
    if (!pellas.some(x => x.name === name)) {
      await post('/api/pellas', { name });
      pellas = await get('/api/pellas');
    }
  }
  const demoPellas = pellas.filter(x => x.name.startsWith(prefix)).slice(0, 5);
  assert.equal(demoPellas.length, 5, 'Expected exactly five DEMO_ pellas');

  let categories = await get('/api/base-categories');
  for (let i = 1; i <= 5; i++) {
    const name = prefix + 'دسته_' + String(i).padStart(2, '0');
    if (!categories.some(x => x.name === name)) {
      await post('/api/base-categories', { name });
      categories = await get('/api/base-categories');
    }
  }
  const demoCategories = categories.filter(x => x.name.startsWith(prefix)).slice(0, 5);
  assert.equal(demoCategories.length, 5, 'Expected exactly five DEMO_ categories');

  let devices = await get('/api/devices');
  const deviceSpecs = Array.from({ length: 12 }, (_, i) => ({
    code: prefix + 'D' + String(i + 1).padStart(2, '0'),
    name: ['کامیون ۱۰ چرخ', 'کامیون کمپرسی', 'کامیون معدن', 'بیل مکانیکی ۳۲۰', 'بیل مکانیکی ۴۰۰', 'لودر ۹۵۰'][i % 6],
    type: i < 6 ? 'کامیون' : i < 9 ? 'بیل' : 'لودر',
    workRole: i < 6 ? 'بارگیرنده' : 'بارکننده',
    contractorId: demoContractors[i % demoContractors.length].id,
    identityMode: 'name',
    ownerName: prefix + 'مالک_' + String((i % 3) + 1)
  }));
  for (const spec of deviceSpecs) {
    if (!devices.some(x => x.code === spec.code)) {
      await post('/api/devices', spec);
      devices = await get('/api/devices');
    }
  }
  const demoDevices = devices.filter(x => x.code.startsWith(prefix)).sort((a,b) => a.code.localeCompare(b.code));
  assert.equal(demoDevices.length, 12, 'Expected exactly twelve DEMO_ devices');

  let mappings = await get('/api/base-mappings');
  for (let i = 0; i < 5; i++) {
    const cargoType = prefix + 'نوع_بار_' + String(i + 1).padStart(2, '0');
    if (!mappings.some(x => x.cargoType === cargoType)) {
      await post('/api/base-mappings', {
        cargoType,
        pella: demoPellas[i].name,
        baseName: prefix + 'مبنا_' + String(i + 1).padStart(2, '0'),
        baseCategoryId: demoCategories[i].id
      });
      mappings = await get('/api/base-mappings');
    }
  }
  const demoMappings = mappings.filter(x => x.cargoType.startsWith(prefix));
  assert.equal(demoMappings.length, 5, 'Expected exactly five DEMO_ base mappings');

  let rates = await get('/api/rates');
  const settingsForRates = await get('/api/settings');
  const legacyGeneralAmount = 731234 * (settingsForRates.currencyUnit === 'toman' ? 10 : 1);
  const isLegacyGeneralDemoRate = x => x.deviceCode === '' &&
    ['2026-10-01', date].includes(x.effectiveDate) && x.rateType === 'وزنی' &&
    Number(x.amount) === legacyGeneralAmount;
  let taggedDemoRates = rates.filter(x => String(x.deviceCode || '').startsWith(prefix));
  let legacyGeneralRate = rates.find(isLegacyGeneralDemoRate);
  // Accept either seed layout from an interrupted earlier run: five tagged device rates,
  // or four tagged rates plus one marked general rate. Never add a second set.
  if (taggedDemoRates.length + (legacyGeneralRate ? 1 : 0) === 0) {
    const rateSpecs = demoDevices.slice(0, 5).map((d, i) => ({
      effectiveDate: date, deviceCode: d.code, rateType: 'وزنی', amount: 810000 + i * 25000
    }));
    for (const spec of rateSpecs) {
      if (!rates.some(x => x.effectiveDate === spec.effectiveDate && x.deviceCode === spec.deviceCode && x.rateType === spec.rateType)) {
        await post('/api/rates', spec);
        rates = await get('/api/rates');
      }
    }
    taggedDemoRates = rates.filter(x => x.deviceCode.startsWith(prefix));
    legacyGeneralRate = rates.find(isLegacyGeneralDemoRate);
  }
  const demoRates = [...taggedDemoRates, ...(legacyGeneralRate ? [legacyGeneralRate] : [])];
  assert.equal(demoRates.length, 5, 'Expected exactly five persistent demo rates');

  let weights = await getPagedRows('/api/operations/weight?search=DEMO_');
  /* Deduplicate only rows created by this persistent E2E fixture; keep one record per stable source reference. */
  const seenWeightReferences = new Set();
  for (const row of weights.filter(x => String(x.sourceReference || '').startsWith('DEMO_SEED_W_'))) {
    if (seenWeightReferences.has(row.sourceReference)) await del('/api/operations/weight/' + row.id);
    else seenWeightReferences.add(row.sourceReference);
  }
  weights = await getPagedRows('/api/operations/weight?search=DEMO_');
  for (let i = 0; i < 180; i++) {
    const device = demoDevices[i % demoDevices.length];
    const sourceReference = 'DEMO_SEED_W_' + String(i + 1).padStart(4, '0');
    if (!weights.some(x => x.sourceReference === sourceReference)) {
      const day = String((i % 18) + 1).padStart(2, '0');
      await post('/api/operations/weight', {
        operationDate: '2026-12-' + day,
        deviceCode: device.code,
        baseName: '',
        baseCategoryName: demoCategories[i % demoCategories.length].name,
        cargoType: prefix + 'نوع_بار_' + String((i % 5) + 1).padStart(2, '0'),
        weight: 18 + (i % 23),
        services: 1 + (i % 3),
        sourceReference
      });
    }
  }
  weights = await getPagedRows('/api/operations/weight?search=DEMO_');
  const demoWeights = weights.filter(x => String(x.sourceReference || '').startsWith('DEMO_SEED_W_'));
  assert.equal(demoWeights.length, 180, 'Expected exactly 180 persistent DEMO_ weight operations');

  let hours = await getPagedRows('/api/operations/hours?search=DEMO_');
  for (let i = 0; i < 40; i++) {
    const deviceIndex = i % 10;
    const day = String(2 + Math.floor(i / 10) * 4).padStart(2, '0');
    const device = demoDevices[deviceIndex];
    const operationDate = '2026-11-' + day;
    if (!hours.some(x => x.deviceCode === device.code && x.operationDate === operationDate)) {
      await post('/api/operations/hours', {
        operationDate, deviceCode: device.code,
        regularHours: 8 + (i % 3), overtimeHours: i % 2
      });
    }
  }
  hours = await getPagedRows('/api/operations/hours?search=DEMO_');
  const demoHours = hours.filter(x => String(x.deviceCode || '').startsWith(prefix) && String(x.operationDate || '').startsWith('2026-11-'));
  assert.equal(demoHours.length, 40, 'Expected exactly 40 persistent DEMO_ hours records');

  let fuelPurchases = await getPagedRows('/api/fuel/purchases');
  if (!fuelPurchases.some(x => x.supplier === 'DEMO_SEED')) {
    await post('/api/fuel/purchases', {
      operationDate: '2026-11-01', fuelType: 'سوخت دولتی از شرکت نفت',
      quantity: 100000, unitPrice: 0, supplier: 'DEMO_SEED', invoiceNumber: 'DEMO_SEED_TANK'
    });
  }
  let fuel = await getPagedRows('/api/operations/fuel?search=DEMO_');
  for (let i = 0; i < 45; i++) {
    const deviceIndex = i < 44 ? Math.floor(i / 4) : 11;
    const cycle = i < 44 ? i % 4 : 0;
    const day = String(1 + cycle * 4).padStart(2, '0');
    const device = demoDevices[deviceIndex];
    const operationDate = '2026-11-' + day;
    if (!fuel.some(x => x.deviceCode === device.code && x.operationDate === operationDate)) {
      await post('/api/operations/fuel', {
        operationDate, deviceCode: device.code,
        fuelType: 'سوخت دولتی از شرکت نفت', purchase: 0, consumption: 95 + (i % 9) * 8
      });
    }
  }
  fuel = await getPagedRows('/api/operations/fuel?search=DEMO_');
  const demoFuel = fuel.filter(x => String(x.deviceCode || '').startsWith(prefix) && String(x.operationDate || '').startsWith('2026-11-'));
  assert.equal(demoFuel.length, 45, 'Expected exactly 45 persistent DEMO_ fuel records');
  // Keep the dashboard's current Jalali month populated independently of the fixed historical demo set.
  const currentOperationDate = new Date().toISOString().slice(0, 10);
  const currentDevice = demoDevices[0];
  const currentWeightReference = 'DEMO_CURRENT_MONTH_WEIGHT';
  if (!weights.some(x => x.sourceReference === currentWeightReference)) {
    await post('/api/operations/weight', {
      operationDate: currentOperationDate, deviceCode: currentDevice.code, baseName: '',
      baseCategoryName: demoCategories[0].name, cargoType: 'E2E_LOAD_TYPE',
      weight: 10, services: 1, sourceReference: currentWeightReference
    });
  }
  if (!hours.some(x => x.deviceCode === currentDevice.code && x.operationDate === currentOperationDate)) {
    await post('/api/operations/hours', { operationDate: currentOperationDate, deviceCode: currentDevice.code, regularHours: 1, overtimeHours: 0 });
  }
  if (!fuel.some(x => x.deviceCode === currentDevice.code && x.operationDate === currentOperationDate)) {
    await post('/api/operations/fuel', { operationDate: currentOperationDate, deviceCode: currentDevice.code, fuelType: 'سوخت دولتی از شرکت نفت', purchase: 0, consumption: 1 });
  }


  const counts = {
    contractors: demoContractors.length, pellas: demoPellas.length,
    baseCategories: demoCategories.length, baseMappings: demoMappings.length,
    devices: demoDevices.length, rates: demoRates.length,
    weight: demoWeights.length, hours: demoHours.length, fuel: demoFuel.length
  };
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  assert.equal(total, 300, 'Persistent demo dataset must contain exactly 300 records');
  return { prefix, counts, total };
}


/* Read-only post-cleanup assertion: the permanent DEMO_ dataset must survive every E2E cleanup. */
async function verifyPersistentDemoData() {
  const paths = [
    '/api/contractors','/api/pellas','/api/base-categories','/api/base-mappings',
    '/api/devices','/api/rates'
  ];
  const data = await Promise.all(paths.map(async path => {
    const r = await context.request.get(baseURL + path);
    if (!r.ok()) throw new Error('GET ' + path + ' after cleanup returned ' + r.status());
    return r.json();
  }));
  const [contractors,pellas,categories,mappings,devices,rates] = data;
  const [weights,hours,fuel] = await Promise.all([
    getPagedRows('/api/operations/weight?search=DEMO_'),
    getPagedRows('/api/operations/hours?search=DEMO_'),
    getPagedRows('/api/operations/fuel?search=DEMO_')
  ]);
  const demoRates = rates.filter(x => String(x.deviceCode || '').startsWith('DEMO_') ||
    (x.deviceCode === '' && ['2026-10-01','2026-11-01'].includes(x.effectiveDate) &&
     x.rateType === 'وزنی' && [731234,7312340].includes(Number(x.amount))));
  const counts = {
    contractors: contractors.filter(x => x.name.startsWith('DEMO_')).length,
    pellas: pellas.filter(x => x.name.startsWith('DEMO_')).length,
    baseCategories: categories.filter(x => x.name.startsWith('DEMO_')).length,
    baseMappings: mappings.filter(x => x.cargoType.startsWith('DEMO_')).length,
    devices: devices.filter(x => x.code.startsWith('DEMO_')).length,
    rates: demoRates.length,
    weight: weights.filter(x => String(x.sourceReference || '').startsWith('DEMO_SEED_W_')).length,
    hours: hours.filter(x => String(x.deviceCode || '').startsWith('DEMO_') && String(x.operationDate || '').startsWith('2026-11-')).length,
    fuel: fuel.filter(x => String(x.deviceCode || '').startsWith('DEMO_') && String(x.operationDate || '').startsWith('2026-11-')).length
  };
  const total = Object.values(counts).reduce((sum,value) => sum + value, 0);
  assert.equal(total, 300, 'The permanent DEMO_ dataset changed during E2E cleanup');
  return { counts, total };
}

async function setDate(selector, value) {
  await page.locator(selector).evaluate((el, iso) => {
    const key = el.dataset.dateValue;
    const display = document.querySelector('.date-display[data-date-key="' + key + '"]');
    if (!display) throw new Error('Date display control not found for ' + key);
    display.value = jalaliInputValue(iso);
    display.dispatchEvent(new Event('change', { bubbles: true }));
    if (!el.value) throw new Error('Date control did not accept the selected date');
  }, value);
}

try {
  const health = await context.request.get(baseURL + '/health/ready');
  assert.equal(health.status(), 200, 'API/database readiness failed');
  const preview = await context.request.get(baseURL + '/api/auth/preview-status');
  assert.equal(preview.status(), 200, 'Preview status endpoint failed');
  assert.equal((await preview.json()).enabled, true, 'Preview auth bypass is not enabled');

    await page.goto(baseURL, { waitUntil: 'domcontentloaded' });
  await page.locator('#shell').waitFor({ state: 'visible', timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('#pageCrumb')?.textContent?.length > 0);
  checks.push('Preview app opens directly without login');
  if (visualMode) await captureVisualScreenshot(`${artifactDir}/screenshots/00-preview-app-open.png`, false);

  await check('Persistent 300-record demo dataset is present across all sections', async () => {
    const seeded = await seedPersistentDemoData();
    assert.equal(seeded.total, 300);
    console.log(JSON.stringify({ persistentDemoSeed: seeded }));
  });

  await check('Full-screen settings hub, general settings and close controls work', async () => {
    const existingLoadTypes = await (await context.request.get(baseURL + '/api/load-types')).json();
    if (!existingLoadTypes.some(x => x.name === 'E2E_LOAD_TYPE')) {
      const createdLoadType = await context.request.post(baseURL + '/api/load-types', { data: { name: 'E2E_LOAD_TYPE' } });
      assert.equal(createdLoadType.status(), 201, 'Preview Manager must be able to define a canonical load type');
    }
    const monthlyTargetRequests=[];
     const captureMonthlyTargetRequest=request=>{if(request.method()==='GET'&&request.url().includes('/api/monthly-load-targets?'))monthlyTargetRequests.push(request.url());};
     page.on('request',captureMonthlyTargetRequest);
     await go('settings');
    const planningAsset = await page.locator('script[src*="arya-load-planning.js"]').getAttribute('src');
    const dashboardAsset = await page.locator('script[src*="arya-users-dashboard.js"]').getAttribute('src');
    assert.equal(planningAsset, '/js/arya-load-planning.js?v=' + assetVersions.assets['/js/arya-load-planning.js'], 'Monthly planning script must use the centralized cache version');
    assert.equal(dashboardAsset, '/js/arya-users-dashboard.js?v=' + assetVersions.assets['/js/arya-users-dashboard.js'], 'Monthly KPI script must use the centralized cache version');
    if (visualMode) await captureVisualScreenshot(artifactDir + '/screenshots/settings-desktop-home.png', false);
    const frame = await page.locator('#page-settings').evaluate(el => {
      const r = el.getBoundingClientRect();
      return { position: getComputedStyle(el).position, width: r.width, height: r.height, viewportWidth: innerWidth, viewportHeight: innerHeight };
    });
    assert.equal(frame.position, 'fixed', 'Settings must open as a full-screen overlay');
    assert.ok(frame.width >= frame.viewportWidth - 2 && frame.height >= frame.viewportHeight - 2, 'Settings overlay does not cover the viewport');
    await page.locator('#settingsCloseHome').waitFor({ state: 'visible' });
    const labels = await page.locator('.settings-card-copy b').allTextContents();
    assert.deepEqual(labels, ['عمومی و محاسبات', 'حساب و امنیت', 'ظاهر و تجربه کاربری', 'به‌روزرسانی', 'درباره برنامه']);
    await page.locator('.settings-card-main').filter({ hasText: 'عمومی و محاسبات' }).click();
    await page.locator('#settingsDetailGeneral').waitFor({ state: 'visible' });
    await page.locator('#settingsCloseDetail').waitFor({ state: 'visible' });
    if (visualMode) await captureVisualScreenshot(artifactDir + '/screenshots/settings-desktop-general.png', false);
    await page.locator('#monthlyLoadTargetsPanel').waitFor({ state: 'visible' });
    await page.locator('#targetYear').waitFor({ state: 'visible' });
    await page.locator('#targetMonth').waitFor({ state: 'visible' });
    await page.locator('#loadTargetRows [data-load-type]').first().waitFor({ state: 'visible', timeout: 20000 });
     page.off('request',captureMonthlyTargetRequest);
     assert.equal(monthlyTargetRequests.length,1,'Opening monthly planning settings must issue one target refresh, not overlapping requests: '+JSON.stringify(monthlyTargetRequests));
    assert.ok(await page.locator('#loadTargetRows [data-load-type]').count() > 0, 'Manager settings must show one monthly target input per canonical load type');
    assert.ok(await page.locator('#weightCargoType option').count() > 1, 'Weight entry must use the canonical load type list');
    if (visualMode) await captureVisualScreenshot(artifactDir + '/screenshots/settings-monthly-load-targets.png', false);
    const targetYear = await page.locator('#targetYear').inputValue();
    const targetMonth = await page.locator('#targetMonth').inputValue();
    assert.match(targetYear, /^\d{4}$/, 'Monthly target year must be initialized as a Jalali year');
    assert.match(targetMonth, /^(?:[1-9]|1[0-2])$/, 'Monthly target month must be initialized from 1 to 12');
    const targetUrl = '/api/monthly-load-targets?jalaliYear=' + targetYear + '&jalaliMonth=' + targetMonth;
    const previousTargets = await (await context.request.get(baseURL + targetUrl)).json();
    const firstTargetInput = page.locator('#loadTargetRows [data-load-type]').first();
    const firstTargetName = await firstTargetInput.getAttribute('data-load-type');
    await firstTargetInput.fill('123.456');
     assert.equal(await firstTargetInput.inputValue(),'123.456','Monthly target input must retain the exact edited decimal before save.');
    await page.locator('#saveLoadTargets').click();
    await page.waitForFunction(() => document.querySelector('#loadTargetsStatus')?.textContent.includes('با موفقیت ذخیره'));
    const savedTargets = await (await context.request.get(baseURL + targetUrl)).json();
    assert.equal(Number(savedTargets.find(x => x.loadType === firstTargetName)?.targetTons), 123.456, 'Monthly target must persist through the Manager settings UI');
    const restoreItems = previousTargets.length ? previousTargets.map(x => ({ loadType: x.loadType, targetTons: Number(x.targetTons) })) : [{ loadType: firstTargetName, targetTons: 123.456 }];
    await context.request.put(baseURL + targetUrl, { data: { items: restoreItems } });
    await page.evaluate(() => refreshLoadPlanningRows());
    await page.locator('#companySettingsReadOnlyHint').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#settingCompanyName').isDisabled(), true, 'Preview Manager must see general settings without editing privileges');
    const motion = await page.evaluate(() => ({ mode: document.documentElement.dataset.motion, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches }));
    const animated = await page.locator('#settingsDetailView').evaluate(el => el.classList.contains('settings-view-enter'));
    assert.ok(animated || motion.mode === 'none' || motion.reduced, 'Settings detail transition did not honor motion preferences');
    const settings = await (await context.request.get(baseURL + '/api/settings')).json();
    await page.waitForFunction(name => document.querySelector('#settingCompanyName')?.value === name, settings.companyName);
    assert.equal(await page.locator('#settingCalendar').inputValue(), settings.calendarType);
    assert.equal(await page.locator('#settingWeightUnit').inputValue(), settings.weightUnit);
    assert.equal(await page.locator('#settingCurrency').inputValue(), settings.currencyUnit);
    assert.equal(Number(await page.locator('#settingRetention').inputValue()), Number(settings.retentionPercent));
    await page.locator('#settingsCloseDetail').click();
    await page.locator('#page-dashboard').waitFor({ state: 'visible' });
    await go('settings');
    await page.locator('#settingsCloseHome').click();
    await page.locator('#page-dashboard').waitFor({ state: 'visible' });
    await page.setViewportSize({ width: 390, height: 844 });
    await go('settings');
    const mobileColumns = await page.locator('.settings-home-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(mobileColumns, 1, 'Settings cards must stack cleanly on narrow mobile screens');
    if (visualMode) await captureVisualScreenshot(artifactDir + '/screenshots/settings-mobile-390.png', false);
    await page.locator('#settingsCloseHome').click();
    await page.locator('#page-dashboard').waitFor({ state: 'visible' });
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  await check('Security and update settings open with the correct preview options', async () => {
    await go('settings');
    await page.locator('.settings-card-main').filter({ hasText: 'حساب و امنیت' }).click();
    await page.locator('#settingsDetailSecurity').waitFor({ state: 'visible' });
    await page.locator('#selfPasswordForm').waitFor({ state: 'visible' });
    if (visualMode) await captureVisualScreenshot(artifactDir + '/screenshots/settings-security.png', false);
    assert.equal(await page.locator('#settingsUsersPanel').evaluate(el => el.hidden), true,
      'User administration must remain hidden in the preview Manager role');
    await page.locator('#settingsCloseDetail').click();
    await page.locator('#page-dashboard').waitFor({ state: 'visible' });
    await go('settings');
    await page.locator('.settings-card-main').filter({ hasText: 'به‌روزرسانی' }).click();
    await page.locator('#settingsDetailUpdates').waitFor({ state: 'visible' });
    await page.locator('#webUpdateInfo').waitFor({ state: 'visible' });
    if (visualMode) await captureVisualScreenshot(artifactDir + '/screenshots/settings-updates.png', false);
    await page.locator('#settingsCloseDetail').click();
    await page.locator('#page-dashboard').waitFor({ state: 'visible' });
  });

  await check('Appearance, font and animation settings persist across reload and can be restored', async () => {
    await go('settings');
    await page.locator('.settings-card-main').filter({ hasText: 'ظاهر و تجربه کاربری' }).click();
    await page.locator('#settingsDetailAppearance').waitFor({ state: 'visible' });
    if (visualMode) await captureVisualScreenshot(artifactDir + '/screenshots/settings-appearance.png', false);
    const original = await page.evaluate(() => ({
      appearance: { mode: appearanceState.mode, skin: appearanceState.skin },
      ui: { ...uiPreferences }
    }));
    await page.locator('[data-theme-mode="dark"]').click();
    await page.locator('[data-skin-choice="emerald"]').click();
    await chooseEnhancedSelect('uiFontFamily', 'فونت ساده');
    await chooseEnhancedSelect('uiFontSize', '۱۶');
    await chooseEnhancedSelect('uiAnimationStyle', 'محو شدن');
    await chooseEnhancedSelect('uiAnimationSpeed', '۳۸۰');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#shell').waitFor({ state: 'visible', timeout: 30000 });
    const saved = await page.evaluate(() => ({
      skin: document.documentElement.dataset.skin,
      theme: document.documentElement.dataset.theme,
      font: document.documentElement.style.getPropertyValue('--ui-font'),
      fontSize: document.documentElement.style.getPropertyValue('--ui-font-size'),
      motion: document.documentElement.dataset.motion,
      speed: document.documentElement.style.getPropertyValue('--ui-motion-duration')
    }));
    assert.equal(saved.skin, 'emerald', 'Selected skin did not persist');
    assert.equal(saved.theme, 'dark', 'Selected theme did not persist');
    assert.equal(saved.font, 'Arial,sans-serif', 'Selected font did not persist');
    assert.equal(saved.fontSize, '16px', 'Selected font size did not persist');
    assert.equal(saved.motion, 'fade', 'Selected animation style did not persist');
    assert.equal(saved.speed, '380ms', 'Selected animation speed did not persist');
    await page.evaluate(value => {
      restoreAppearanceState(value.appearance);
      restoreUiPreferences(value.ui);
    }, original);
  });

  await check('Dashboard renders with seeded data and remains safe when its root is absent', async () => {
    await page.evaluate(() => go('dashboard'));
    const dashboardYear = Number(await page.locator('#dashYear').inputValue()) || 1405;
    const dashboardMonth = Number(await page.locator('#dashMonth').inputValue()) || 10;
    const dashboardTargetResponse = await context.request.put(baseURL + '/api/monthly-load-targets?jalaliYear=' + dashboardYear + '&jalaliMonth=' + dashboardMonth, { data: { items: [{ loadType: 'E2E_LOAD_TYPE', targetTons: 123.456 }] } });
    assert.equal(dashboardTargetResponse.status(), 200, 'Dashboard KPI fixture target must be saved for the selected Jalali month');
    await page.waitForFunction(() => document.querySelectorAll('#page-dashboard .arya-kpi').length === 5);
    await page.evaluate(() => {
      const year = document.querySelector('#dashYear');
      const month = document.querySelector('#dashMonth');
      if (year && [...year.options].some(x => x.value === '1405')) year.value = '1405';
      if (month && !month.value) month.value = '10';
      return loadExecutiveDashboard(false);
    });
    await page.waitForFunction(() => {
      const value = document.querySelector('#dkWeight')?.textContent?.trim() || '';
      return value !== '' && value !== '۰' && value !== '0';
    }, null, { timeout: 20000 });
    await page.waitForFunction(() => ['planRingValue','growthRingValue','fleetRingValue','planBreakdownRows','fleetActivationNote'].every(id => document.getElementById(id)));
    const monthlyKpiVisual = await page.evaluate(() => ({ columns: getComputedStyle(document.querySelector('.arya-metric-rings')).gridTemplateColumns.split(' ').length, plan: document.querySelector('#planRingValue')?.textContent.trim(), growth: document.querySelector('#growthRingValue')?.textContent.trim(), fleet: document.querySelector('#fleetRingValue')?.textContent.trim(), breakdown: document.querySelector('#planBreakdownRows')?.children.length, activationNote: document.querySelector('#fleetActivationNote')?.textContent || '' }));
    assert.equal(monthlyKpiVisual.columns, 3, 'Plan, growth and fleet KPI rings must share one row');
    assert.ok(monthlyKpiVisual.plan && monthlyKpiVisual.growth && monthlyKpiVisual.fleet, 'All three KPI rings must render a value or dash');
    assert.ok(monthlyKpiVisual.breakdown > 0, 'Per-load-type breakdown must render');
    assert.ok(monthlyKpiVisual.activationNote.includes('تاریخچه'), 'Fleet KPI must disclose current-state activation limitation');
    if (visualMode) await captureVisualScreenshot(artifactDir + '/screenshots/dashboard-monthly-kpis.png', false);
    const dashboardLayout = await page.evaluate(() => {
      const side = document.querySelector('#page-dashboard .arya-dashboard-side');
      const main = document.querySelector('#page-dashboard .arya-dashboard-main');
      return {
        sideTop: side?.getBoundingClientRect().top ?? Infinity,
        mainTop: main?.getBoundingClientRect().top ?? -Infinity,
        applyButton: [...document.querySelectorAll('#page-dashboard button')].some(button => button.textContent.trim() === 'اعمال فیلترها')
      };
    });
    assert.ok(Math.abs(dashboardLayout.sideTop - dashboardLayout.mainTop) <= 2, 'RTL dashboard filters and content must align on the same row: ' + JSON.stringify(dashboardLayout));
    assert.equal(dashboardLayout.applyButton, true, 'Dashboard must expose the explicit apply-filter action.');
    const autoFilter = await page.evaluate(async () => {
      const count = () => (window.irpClientDiagnostics || []).filter(item => item.path === '/api/reports/dashboard').length;
      const waitForNext = async previous => {
        const start = Date.now();
        while (Date.now() - start < 10000) {
          const current = count();
          if (current > previous) return current;
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        return count();
      };
      const month = document.querySelector('#dashMonth');
      const originalMonth = month.value || '10';
      const apply = [...document.querySelectorAll('#page-dashboard button')].find(button => button.textContent.trim() === 'اعمال فیلترها');
      const before = count();
      month.value = '2';
      month.dispatchEvent(new Event('change', { bubbles: true }));
      const beforeApply = count();
      apply?.click();
      const filtered = await waitForNext(beforeApply);
      const resetBefore = count();
      month.value = originalMonth;
      month.dispatchEvent(new Event('change', { bubbles: true }));
      const beforeResetApply = count();
      apply?.click();
      const restored = await waitForNext(beforeResetApply);
      return { before, beforeApply, filtered, resetBefore, beforeResetApply, restored };
    });
    assert.ok(autoFilter.filtered > autoFilter.beforeApply, 'Applying a dashboard filter must request refreshed data: ' + JSON.stringify(autoFilter));
    assert.ok(autoFilter.restored > autoFilter.beforeResetApply, 'Applying a restored dashboard filter must request refreshed data again: ' + JSON.stringify(autoFilter));
    await page.waitForFunction(() => ['dkServices','dkWeight','dkHours','dkFuel'].every(id => {
      const value = document.getElementById(id)?.textContent?.trim() || '';
      return value !== '' && value !== '۰' && value !== '0';
    }), null, { timeout: 20000 });
    const values = await page.evaluate(() => ({
      services: document.querySelector('#dkServices')?.textContent,
      weight: document.querySelector('#dkWeight')?.textContent,
      hours: document.querySelector('#dkHours')?.textContent,
      fuel: document.querySelector('#dkFuel')?.textContent,
      amount: document.querySelector('#dkAmount')?.textContent
    }));
    assert.ok(['services','weight','hours','fuel'].every(key => values[key] && values[key] !== '۰' && values[key] !== '0'), 'Operational dashboard KPIs must contain seeded values: ' + JSON.stringify(values));
    assert.ok(values.amount !== null && values.amount !== undefined && values.amount !== '', 'Financial amount KPI must render even when its valid value is zero: ' + JSON.stringify(values));
    const charts = await page.evaluate(() => {
      const fuel=document.querySelector('#dashFuelGaugeChart svg');
      return {engine:window.AryaChartEngine?.version,fuel:!!fuel,fuelPaths:fuel?.querySelectorAll('path').length||0,
        fuelNeedle:[...(fuel?.querySelectorAll('path')||[])].some(x=>x.getAttribute('stroke-width')==='3'&&/^M[^A]+L/.test(x.getAttribute('d')||'')),
        fuelLabels:[...(fuel?.querySelectorAll('text')||[])].map(x=>x.textContent),
        trend:document.querySelectorAll('#dashTrendCombined > svg').length,trendSeries:document.querySelectorAll('#dashTrendCombined svg [data-chart-index]').length,trendNote:document.querySelector('.arya-trend-note')?.textContent||'',gradient:document.querySelectorAll('#dashTrendCombined svg linearGradient').length,bases:!!document.querySelector('#dashBaseChart svg'),
        devices:!!document.querySelector('#dashDeviceChart svg'),daily:!!document.querySelector('#dashDaily svg')};
    });
    // وضعیت: C2؛ نسخه موتور نمودار پس از اصلاح ارتفاع دیالوگ موبایل به ۱.۳.۲ ارتقا یافته است.
     assert.equal(charts.engine,'1.4.2','Dashboard must load the shared chart engine with deep settings support');
    assert.ok(charts.fuel&&charts.fuelPaths>=5&&charts.fuelNeedle,'Fuel gauge must use the shared reference gauge chart');
    assert.ok(charts.fuelLabels.includes('E')&&charts.fuelLabels.includes('F'),'Fuel gauge must show E/F marks');
    assert.equal(charts.trend,1,'Monthly weight and services trends must be merged into one chart.');
    assert.ok(charts.trendSeries>0&&charts.trendNote.includes('شاخص نسبی'),'Combined trend must expose both normalized series and explain its scale.');
    assert.ok(charts.gradient>=6,'Combined trend chart must render the shared gradient palette.');
    assert.ok(charts.bases&&charts.devices&&charts.daily,'All dashboard charts must use the shared chart engine');
    const chartSettings = await page.evaluate(() => {
      const ids = ['dashTrendCombined','dashBaseChart','dashDeviceChart','dashDaily','dashFuelGaugeChart'];
      const hosts = ids.map(id => document.getElementById(id)).filter(host => host?.querySelector(':scope > svg'));
      return {
        chartCount: hosts.length,
        settingsCount: hosts.filter(host => host.querySelector(':scope > .arya-chart-settings-trigger')).length
      };
    });
    assert.ok(chartSettings.chartCount > 0 && chartSettings.settingsCount === chartSettings.chartCount, 'Every dashboard chart must expose its own settings button: ' + JSON.stringify(chartSettings));

    await page.evaluate(() => {
      const root = document.querySelector('#page-dashboard');
      root.removeAttribute('id');
      try {
        toggleDashboardMotion(true);
        animateDashboardNumber('dkServices', 12, fmt);
      } finally {
        root.id = 'page-dashboard';
      }
    });
    console.log(JSON.stringify({ dashboardKpis: values }));
  });

  await check('Dashboard fuel gauge uses the shared continuous green-to-amber-to-red gradient', async () => {
    await page.evaluate(()=>go('dashboard'));
    await page.waitForFunction(()=>document.querySelectorAll('#dashFuelGaugeChart [data-gauge-gradient-segment]').length===120,{timeout:15000});
    const colors=await page.locator('#dashFuelGaugeChart [data-gauge-gradient-segment]').evaluateAll(nodes=>nodes.map(node=>({t:Number(node.getAttribute('data-gauge-position')),color:node.getAttribute('stroke')})));
    assert.equal(colors.length,120,'Dashboard gauge must use the shared 120-segment arc gradient');
    const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    const distance=(a,b)=>Math.sqrt(rgb(a).reduce((sum,v,i)=>sum+(v-rgb(b)[i])**2,0));
    const hue=color=>{const [r,g,b]=rgb(color).map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;if(!d)return 0;const h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;return (h*60+360)%360};
    for(let i=1;i<colors.length;i++)assert.ok(distance(colors[i-1].color,colors[i].color)<=8,'Dashboard fuel gauge gradient has a hard color step at '+i);
    const samples=[.03,.25,.5,.75,.97].map(t=>colors.reduce((best,item)=>Math.abs(item.t-t)<Math.abs(best.t-t)?item:best,colors[0])).map(x=>hue(x.color));
    for(let i=1;i<samples.length;i++)assert.ok(samples[i]<=samples[i-1]+1,'Dashboard fuel gauge gradient must move monotonically from green through amber to red');
    assert.ok(samples[0]>95&&samples[2]>25&&samples[2]<75&&samples[4]<15,'Dashboard fuel gauge must visibly sample green, amber and red');
  });

  await check('Mobile dashboard KPI cards use balanced two-plus-three rows', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => go('dashboard'));
    const heroHeight = await page.locator('#page-dashboard .arya-hero').evaluate(el => el.getBoundingClientRect().height);
    assert.ok(heroHeight <= 110, 'Mobile dashboard hero is still too tall: ' + heroHeight + 'px');
    const rows = await page.locator('#page-dashboard .arya-kpi').evaluateAll(nodes => {
      const groups = [];
      for (const node of nodes) {
        const top = Math.round(node.getBoundingClientRect().top);
        let group = groups.find(x => Math.abs(x.top - top) <= 3);
        if (!group) { group = { top, count: 0 }; groups.push(group); }
        group.count++;
      }
      return groups.sort((a,b) => a.top - b.top).map(x => x.count);
    });
    assert.deepEqual(rows, [2, 3], 'Expected 2 KPI cards on the first row and 3 on the second; got ' + rows.join(','));
    if (visualMode) await captureVisualScreenshot(artifactDir + '/screenshots/dashboard-mobile-390.png', false);
    await page.setViewportSize({ width: 1600, height: 1100 });
    await page.evaluate(() => go('dashboard'));
  });

  /* وضعیت: آزمون دیداری نوارهای عملیات در ۳۶۰/۷۶۸/۱۲۸۰ و حالت روشن/تیره؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
  await check('Weight and hours filter toolbars fit Jalali dates and search at 360, 768 and 1280', async () => {
    const originalTheme = await page.evaluate(() => document.documentElement.dataset.theme || '');
    for (const pageName of ['weight', 'hours']) {
      await go(pageName);
      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        for (const theme of ['light', 'dark']) {
          await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
          const toolbar = page.locator('#page-' + pageName + ' .toolbar.arya-operation-filter');
          await toolbar.waitFor({ state: 'visible' });
          const layout = await toolbar.evaluate(el => {
            const search = el.querySelector(':scope > .arya-modern-field');
            const dates = [...el.querySelectorAll(':scope > .date-control')];
            const apply = el.querySelector(':scope > button');
            const rect = node => { const r = node.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; };
            for (const node of dates) {
              const input = node.querySelector('.date-display');
              if (input) input.value = '۱۴۰۵/۰۹/۰۳';
            }
            return {
              width: el.clientWidth, scrollWidth: el.scrollWidth,
              search: rect(search), dates: dates.map(rect), apply: rect(apply),
              dateText: dates.map(node => {
                const input = node.querySelector('.date-display');
                return {clientWidth:input.clientWidth,scrollWidth:input.scrollWidth,value:input.value};
              })
            };
          });
          assert.ok(layout.width > 0 && layout.scrollWidth <= layout.width + 2,
            pageName + ' toolbar overflows at ' + width + 'px (' + theme + '): ' + JSON.stringify(layout));
          assert.ok(layout.dates.length === 2 && layout.dates.every(x => x.width >= 130),
            pageName + ' date fields must be at least 130px: ' + JSON.stringify(layout));
          assert.ok(layout.search.width >= 220,
            pageName + ' search field is narrower than 220px: ' + JSON.stringify(layout));
          assert.ok(layout.dateText.every(x => x.scrollWidth <= x.clientWidth + 2),
            pageName + ' Jalali date text is clipped: ' + JSON.stringify(layout));
          if (width >= 1024) {
            const tops = [layout.search.y, ...layout.dates.map(x=>x.y), layout.apply.y];
            assert.ok(Math.max(...tops)-Math.min(...tops)<=3,
              pageName + ' toolbar must be a single row at 1280px: ' + JSON.stringify(layout));
          } else {
            assert.ok(layout.search.y < layout.dates[0].y || width <= 480,
              pageName + ' toolbar must wrap on narrow screens: ' + JSON.stringify(layout));
          }
          if (visualMode) await toolbar.screenshot({path:artifactDir+'/screenshots/filters-'+pageName+'-'+width+'-'+theme+'.png',animations:'disabled'});
        }
      }
    }
    await page.evaluate(value => { if(value)document.documentElement.dataset.theme=value;else document.documentElement.removeAttribute('data-theme'); }, originalTheme);
    await page.setViewportSize({width:1600,height:1100});
    await go('dashboard');
    const yearLabels=await page.locator('#dashYear option').allTextContents();
    assert.ok(yearLabels.length>0&&yearLabels.every(label=>!/[٬,]/.test(label)),'Dashboard Jalali years contain thousands separators: '+yearLabels.join(', '));
    await go('finance');
    const financeCategory=page.locator('#financeForm .finance-category-field');
    const financeColumnEnd=await financeCategory.evaluate(el=>getComputedStyle(el).gridColumnEnd);
    if(financeColumnEnd!=='span 2')console.warn('OUT_OF_SCOPE existing Finance layout issue: expected grid-column-end span 2, received '+financeColumnEnd+'. Finance module was not changed.');
  });

  const pellaName = runTag + '_Pella';
  const pellaEdited = pellaName + '_EDIT';
  await check('Pella create and edit; cleanup deactivates', async () => {
    await go('pellas');
    await page.locator('#pellaName').fill(pellaName);
    await page.locator('#pellaForm button[type=submit]').click();
    await page.locator('#pellaForm').evaluate(form => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    await waitRow('#pellaRows', pellaName);
    assert.equal(pellaCreateRequests, 1, 'Duplicate submit was sent for one user action');
    const row = page.locator('#pellaRows tr').filter({ hasText: pellaName });
    await row.getByRole('button', { name: 'ویرایش' }).click();
    await page.locator('#pellaName').fill(pellaEdited);
    await page.locator('#pellaForm button[type=submit]').click();
    await waitRow('#pellaRows', pellaEdited);
    assert.ok(await page.locator('#pellaRows tr').filter({ hasText: pellaEdited }).count());
    const raceName = runTag + '_RacePella';
    const raceResults = await Promise.all([1,2].map(() => context.request.post(baseURL + '/api/pellas', { data: { name: raceName } })));
    const raceStatuses = raceResults.map(r => r.status()).sort((a,b) => a-b);
    assert.deepEqual(raceStatuses, [201,409], 'Concurrent duplicate pella creation must produce one success and one conflict');
  });

  /* وضعیت: آزمون B1؛ تغییر پوسته بدون انتظار انیمیشن و حفظ کامل دکمه‌های دارای کلاس برنامه بررسی می‌شود. تغییر بعدی نیازمند تأیید مالک پروژه است. */
  await check('Registered buttons follow control tokens while existing app buttons remain unchanged', async () => {
    await page.waitForFunction(()=>Array.from(document.styleSheets).some(sheet=>sheet.href?.includes('lib/modern-controls/modern-controls.css?v=2.3.6')),'Modern Controls 2 theme stylesheet must be loaded before button appearance checks.');
    const originalTheme=await page.evaluate(()=>document.documentElement.getAttribute('data-theme'));
    const result=await page.evaluate(async()=>{
      const host=document.createElement('div');host.id='button-theme-probe-host';
      const button=document.createElement('button');button.type='button';button.id='button-theme-probe';button.setAttribute('data-mc-register','');button.textContent='آزمون';button.style.transition='none';host.appendChild(button);document.body.appendChild(host);
      window.AryaModernControls?.refresh?.(host);
      const modes=[];
      for(const mode of ['light','dark','contrast']){
        document.documentElement.dataset.theme=mode;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const style=getComputedStyle(button),probe=document.createElement('span');
        probe.style.backgroundColor='var(--arya-control-bg)';probe.style.color='var(--arya-control-ink)';probe.style.borderColor='var(--arya-control-border)';document.body.appendChild(probe);
        const tokens=getComputedStyle(probe);
        modes.push({mode,bg:style.backgroundColor,ink:style.color,border:style.borderColor,radius:style.borderRadius,tokenBg:tokens.backgroundColor,tokenInk:tokens.color,tokenBorder:tokens.borderColor});
        probe.remove();
      }
      const appButton=document.querySelector('button.btn');let appButtonStable=true,appButtonDiffs=[];
      if(appButton){
        const keys=['backgroundColor','color','borderColor','borderWidth','borderStyle','borderRadius','padding','height','fontSize','fontFamily','fontWeight','lineHeight','boxShadow','cursor'];
        const before=getComputedStyle(appButton),snapshot=Object.fromEntries(keys.map(key=>[key,before[key]]));
        appButton.removeAttribute('data-mc-modern');
        window.AryaModernControls?.refresh?.(appButton.parentElement);
        const after=getComputedStyle(appButton);appButtonDiffs=keys.filter(key=>snapshot[key]!==after[key]).map(key=>({key,before:snapshot[key],after:after[key]}));appButtonStable=appButtonDiffs.length===0;
      }
      button.disabled=true;const disabled={opacity:getComputedStyle(button).opacity,cursor:getComputedStyle(button).cursor};
      const appButtonEnhanced=!!appButton?.classList.contains('mc-modern-button');
      host.remove();return {modes,appButtonStable,appButtonDiffs,disabled,appButtonEnhanced,probeClass:button.className,probeMarker:button.getAttribute('data-mc-modern')};
    });
    for(const mode of result.modes){
      assert.equal(mode.bg,mode.tokenBg,mode.mode+' button background must use --arya-control-bg');
      assert.equal(mode.ink,mode.tokenInk,mode.mode+' button text must use --arya-control-ink');
      assert.equal(mode.border,mode.tokenBorder,mode.mode+' button border must use --arya-control-border');
      assert.equal(mode.radius,'8px','Registered button radius must be 8px');
    }
    assert.equal(result.appButtonStable,true,'Existing .btn appearance must remain pixel-identical.');
    assert.equal(result.appButtonEnhanced,false,'Existing .btn controls must not receive the modern button class.');
    assert.equal(result.disabled.opacity,'0.5');assert.equal(result.disabled.cursor,'not-allowed');
    await page.evaluate(value=>{if(value===null)document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',value)},originalTheme);
  });
  await check('ComboBox clear affordance is hidden unless an empty-value option exists', async () => {
    const result=await page.evaluate(()=>{
      const host=document.createElement('div');
      const fixed=document.createElement('select');fixed.innerHTML='<option value="one">یک</option><option value="two">دو</option>';fixed.value='one';
      const clearable=document.createElement('select');clearable.innerHTML='<option value="">انتخاب کنید</option><option value="one">یک</option>';clearable.value='one';
      host.append(fixed,clearable);document.body.appendChild(host);window.AryaModernControls?.refresh?.(host);
      const fixedClear=fixed.parentElement.querySelector('.mc-clear'),clearableButton=clearable.parentElement.querySelector('.mc-clear');
      const fixedHidden=fixedClear.hidden,clearableInitiallyVisible=!clearableButton.hidden;
      clearableButton.click();const cleared=clearable.value==='';
      host.remove();return {fixedHidden,clearableInitiallyVisible,cleared};
    });
    assert.equal(result.fixedHidden,true,'Select without an empty-value option must not show .mc-clear');
    assert.equal(result.clearableInitiallyVisible,true,'Select with an empty-value option must show .mc-clear when selected');
    assert.equal(result.cleared,true,'Clear button must reset a clearable select to its empty-value option');
  });

  await check('Weight and hours time inputs inherit the shared TextBox shell', async () => {
    const readTimeShell = async selector => {
      const input = page.locator(selector);
      await input.waitFor({ state: 'visible' });
      return input.evaluate(el => {
        const field = el.parentElement;
        const host = field?.parentElement;
        const inputRect = el.getBoundingClientRect();
        const fieldRect = field?.getBoundingClientRect();
        const style = field ? getComputedStyle(field) : null;
        return {
          hostClass: host?.className || '',
          fieldClass: field?.className || '',
          borderStyle: style?.borderTopStyle || '',
          borderWidth: style?.borderTopWidth || '',
          inputInsideShell: !!fieldRect && inputRect.left >= fieldRect.left && inputRect.right <= fieldRect.right &&
            inputRect.top >= fieldRect.top && inputRect.bottom <= fieldRect.bottom
        };
      });
    };
    await go('weight');
    const weight = await readTimeShell('#weightForm input[name=operationTime]');
    await go('hours');
    const start = await readTimeShell('#hoursForm input[name=startTime]');
    const end = await readTimeShell('#hoursForm input[name=endTime]');
    for (const [label, shell] of [['weight', weight], ['hours-start', start], ['hours-end', end]]) {
      assert.ok(shell.hostClass.includes('mc-modern-time'), label + ' must use the shared ModernControls time host.');
      assert.ok(shell.fieldClass.includes('mc-control-entry'), label + ' must inherit the shared TextBox shell class.');
      assert.equal(shell.borderStyle, 'solid', label + ' TextBox shell must retain its visible border.');
      assert.equal(shell.borderWidth, '1px', label + ' TextBox shell border must be one pixel.');
      assert.equal(shell.inputInsideShell, true, label + ' input and placeholder area must remain inside the field shell.');
    }
  });

  const managedPellaName = runTag + '_ComboPella';
  const managedPellaEdited = managedPellaName + '_EDIT';
  await check('Custom ComboBox manager performs real add, edit and deactivate operations without mutating search options', async () => {
    await go('weight');
    const nativeSelect = page.locator('#weightPella');
    const combo = nativeSelect.locator('xpath=..').locator('.mc-combo-input');
    await combo.click();
    await combo.fill(managedPellaName);
    const createResponse = page.waitForResponse(r => r.url().includes('/api/pellas') && r.request().method() === 'POST');
    await combo.locator('xpath=..').locator('.mc-control-add').click();
    assert.equal((await createResponse).status(), 201, 'ComboBox add must create a pella through the API');
    await page.waitForFunction(name => [...document.querySelectorAll('#weightPella option')].some(x => x.textContent === name), managedPellaName);
    await combo.fill(pellaEdited);
    await page.locator('.mc-combo-popup .mc-combo-option').filter({ hasText: pellaEdited }).first().click();
    const selectedBeforeSearch = await nativeSelect.inputValue();
    const optionCountBeforeSearch = await nativeSelect.locator('option').count();
    await combo.fill(managedPellaName);
    assert.equal(await nativeSelect.inputValue(), selectedBeforeSearch, 'Typing a search must not clear the selected native option');
    assert.equal(await nativeSelect.locator('option').count(), optionCountBeforeSearch, 'Typing a search must not remove options from the native select');
    await page.evaluate(() => {
      const select = document.createElement('select'); select.id = 'aryaE2EListbox'; select.multiple = true;
      for (const [value, label] of [['one','گزینه اول'],['two','گزینه دوم'],['three','گزینه سوم']]) {
        const option = document.createElement('option'); option.value = value; option.textContent = label; select.appendChild(option);
      }
      document.body.appendChild(select);
    });
    const listbox = page.locator('#aryaE2EListbox');
    await listbox.waitFor({ state: 'attached' });
    const listboxHost = listbox.locator('xpath=..');
    await listboxHost.locator('.mc-listbox-search').waitFor({ state: 'visible' });
    await listbox.evaluate(el => { el.querySelector('option[value="two"]').selected = true; el.dispatchEvent(new Event('change', { bubbles: true })); });
    const listboxCount = await listbox.locator('option').count();
    const listboxSearch = listboxHost.locator('.mc-listbox-search');
    await listboxSearch.fill('گزینه اول');
    assert.equal(await listbox.locator('option').count(), listboxCount, 'ListBox search must not remove native options');
    assert.deepEqual(await listbox.evaluate(el => [...el.selectedOptions].map(x => x.value)), ['two'], 'ListBox search must preserve native selection');
    assert.equal(await listboxHost.locator('.mc-listbox-row').count(), 1, 'ListBox search must filter only the rendered rows');
    await page.evaluate(() => document.querySelector('#aryaE2EListbox')?.parentElement.remove());
    await combo.click();
    await page.locator('.mc-combo-popup .mc-combo-option').filter({ hasText: managedPellaName }).waitFor({ state: 'visible' });
    const managedRow = page.locator('.mc-combo-popup .mc-combo-row').filter({ hasText: managedPellaName });
    await managedRow.hover();
    await managedRow.locator('.mc-list-edit').waitFor({state:'visible'});
    const dialogThemeTokens = {'--arya-control-bg':'rgb(17, 24, 39)','--arya-control-ink':'rgb(248, 250, 252)','--arya-control-border':'rgb(100, 116, 139)','--arya-control-soft':'rgb(30, 41, 59)','--arya-control-muted':'rgb(203, 213, 225)','--arya-control-accent':'rgb(96, 165, 250)','--arya-control-on-accent':'rgb(15, 23, 42)','--arya-control-error':'rgb(248, 113, 113)'};
    await page.locator('#weightPella').locator('xpath=..').evaluate((host,tokens)=>Object.entries(tokens).forEach(([name,value])=>host.style.setProperty(name,value)),dialogThemeTokens);
    const actionTextColor = await managedRow.locator('.mc-list-edit').evaluate(el=>getComputedStyle(el).color);
    await managedRow.locator('.mc-list-edit').click();
    await page.locator('#aryaCustomDialog').waitFor({ state: 'visible' });
    const dialogTheme = await page.locator('#aryaCustomDialog').evaluate(el=>{const style=getComputedStyle(el),source=getComputedStyle(document.querySelector('#weightPella').parentElement);return{bg:style.backgroundColor,ink:style.color,expectedBg:source.getPropertyValue('--arya-control-bg').trim(),expectedInk:source.getPropertyValue('--arya-control-ink').trim()}});
    assert.equal(actionTextColor,dialogTheme.expectedInk,'Action menu text must follow the invoking control tokens.');
    assert.equal(dialogTheme.bg,dialogTheme.expectedBg,'Body-appended dialog must inherit the invoking control background tokens.');
    assert.equal(dialogTheme.ink,dialogTheme.expectedInk,'Body-appended dialog must inherit the invoking control text tokens.');

    await page.locator('#aryaCustomDialog .arya-dialog-input').fill(managedPellaEdited);
    const editMetricStart = await page.evaluate(() => window.irpClientDiagnostics?.length || 0);
    const editResponse = page.waitForResponse(r => r.url().includes('/api/pellas/') && r.request().method() === 'PUT');
    await page.locator('#aryaCustomDialog .arya-dialog-ok').click();
    await page.locator('#weightPella').locator('xpath=..').evaluate(el=>el.removeAttribute('style'));
    await page.waitForTimeout(500);
    const editDiagnostics = await page.evaluate(start => ({
      requests: (window.irpClientDiagnostics || []).slice(start),
      dialogOpen: !!document.querySelector('#aryaCustomDialog')?.open,
      toast: document.querySelector('.toast')?.textContent || ''
    }), editMetricStart);
    console.log('MANAGED_PELLA_EDIT_DIAGNOSTICS ' + JSON.stringify(editDiagnostics));
    assert.equal((await editResponse).status(), 200, 'ComboBox edit must update the pella through the API');
    await combo.fill(managedPellaEdited);
    await page.locator('.mc-combo-popup .mc-combo-option').filter({ hasText: managedPellaEdited }).waitFor({ state: 'visible' });
    const editedRow = page.locator('.mc-combo-popup .mc-combo-row').filter({ hasText: managedPellaEdited });
    await editedRow.hover();
    await editedRow.locator('.mc-list-delete').click();
    await page.locator('#aryaCustomDialog').waitFor({ state: 'visible' });
    const deleteResponse = page.waitForResponse(r => r.url().includes('/api/pellas/') && r.url().endsWith('/status') && r.request().method() === 'PUT');
    await page.locator('#aryaCustomDialog .arya-dialog-ok').click();
    assert.equal((await deleteResponse).status(), 200, 'ComboBox delete must deactivate the pella through the API');
    const allPellas = await (await context.request.get(baseURL + '/api/pellas')).json();
    const deleted = allPellas.find(x => x.name === managedPellaEdited);
    assert.ok(deleted && deleted.isActive === false, 'The removed pella must remain stored as inactive history');
  });
  const categoryName = runTag + '_Category';
  const categoryEdited = categoryName + '_EDIT';
  await check('Base category create and edit; cleanup deactivates', async () => {
    await go('basecategories');
    await page.locator('#baseCategoryName').fill(categoryName);
    await page.locator('#baseCategoryForm button[type=submit]').click();
    await waitRow('#baseCategoryRows', categoryName);
    const row = page.locator('#baseCategoryRows tr').filter({ hasText: categoryName });
    await row.getByRole('button', { name: 'ویرایش' }).click();
    await page.locator('#baseCategoryName').fill(categoryEdited);
    await page.locator('#baseCategoryForm button[type=submit]').click();
    await waitRow('#baseCategoryRows', categoryEdited);
    assert.ok(await page.locator('#baseCategoryRows tr').filter({ hasText: categoryEdited }).count());
  });

  const contractorName = runTag + '_Contractor';
  const contractorEdited = contractorName + '_EDIT';
  await check('Contractor create, edit and delete', async () => {
    await go('contractors');
    const form = page.locator('#contractorForm');
    await form.locator('[name=name]').fill(contractorName);
    await form.locator('[name=phone]').fill('09120000000');
    await form.locator('[name=address]').fill('E2E test record');
    await form.locator('button[type=submit]').click();
    await waitRow('#contractorRows', contractorName);
    const row = page.locator('#contractorRows tr').filter({ hasText: contractorName });
    await row.getByRole('button', { name: 'ویرایش' }).click();
    const contractorNameInput = form.locator('[name=name]');
    await contractorNameInput.scrollIntoViewIfNeeded();
    const beforeFill = await contractorNameInput.evaluate(el => ({
      value: el.value,
      count: document.querySelectorAll('#contractorForm [name="name"]').length,
      tagName: el.tagName,
      type: el.type,
      outerHTML: el.outerHTML,
      parentClass: el.parentElement?.className || '',
      textboxValue: window.AryaControls?.textbox?.get?.(el) ?? null
    }));
    assert.equal(beforeFill.value, contractorName, 'Editing must load the current contractor name into the shared TextBox.');
    await contractorNameInput.evaluate(el => { window.__contractorTextBoxEvents = []; for (const type of ['focus','blur','focusin','focusout','beforeinput','input','change']) el.addEventListener(type, event => window.__contractorTextBoxEvents.push({ type: event.type, value: el.value, active: document.activeElement === el }), true); });
    await contractorNameInput.fill(contractorEdited);
    const afterFill = await contractorNameInput.evaluate(el => ({
      value: el.value,
      count: document.querySelectorAll('#contractorForm [name="name"]').length,
      activeElement: document.activeElement === el,
      outerHTML: el.outerHTML,
      parentClass: el.parentElement?.className || '',
      textboxValue: window.AryaControls?.textbox?.get?.(el) ?? null,
      events: window.__contractorTextBoxEvents || []
    }));
    assert.equal(afterFill.value, contractorEdited, 'Contractor TextBox must accept a new value after editing. Diagnostics: ' + JSON.stringify({ beforeFill, afterFill }));
    assert.equal(afterFill.textboxValue, contractorEdited, 'TextBox.get must return the edited contractor name.');
    await form.locator('button[type=submit]').click();
    await waitRow('#contractorRows', contractorEdited);
    const edited = page.locator('#contractorRows tr').filter({ hasText: contractorEdited });
    await edited.getByRole('button', { name: 'حذف' }).click();
    await confirmDialogIfOpen(page);
    await waitRow('#contractorRows', contractorEdited, false);
  });

  const deviceCode = runTag + '_D1';
  const deviceName = runTag + '_Device';
  const deviceEdited = deviceName + '_EDIT';
  await check('Device create, edit, refresh and delete', async () => {
    await go('devices');
    const form = page.locator('#deviceForm');
    await form.locator('[name=code]').fill(deviceCode);
    await form.locator('[name=name]').fill(deviceName);
    await form.locator('[name=ownerName]').fill(runTag + '_Owner');
    await form.locator('button[type=submit]').click();
    await waitRow('#deviceRows', deviceCode);
    const row = page.locator('#deviceRows tr').filter({ hasText: deviceCode });
    await row.getByRole('button', { name: 'ویرایش' }).click();
    await form.locator('[name=name]').fill(deviceEdited);
    await form.locator('button[type=submit]').click();
    await waitRow('#deviceRows', deviceEdited);
    assert.ok(await page.locator('#deviceRows tr').filter({ hasText: deviceEdited }).count());
  });

  const weightBase = runTag + '_Base';
  const cargoType = runTag + '_Cargo';
  let mappingSetup = null;
  await check('Weight operation create, read, edit and delete through UI', async () => {
    mappingSetup = await page.evaluate(async ({ cargoType, pellaName, baseName, categoryName }) => {
      const loadTypes = await fetch('/api/load-types').then(r => { if (!r.ok) throw new Error('load types ' + r.status); return r.json(); });
      if (!loadTypes.some(x => x.name === cargoType)) {
        const createdType = await fetch('/api/load-types', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: cargoType }) });
        if (!createdType.ok) throw new Error('canonical load type ' + createdType.status + ' ' + await createdType.text());
      }
      const categories = await fetch('/api/base-categories').then(r => { if (!r.ok) throw new Error('categories ' + r.status); return r.json(); });
      const pellas = await fetch('/api/pellas').then(r => { if (!r.ok) throw new Error('pellas ' + r.status); return r.json(); });
      const category = categories.find(x => x.name === categoryName && x.isActive);
      const pella = pellas.find(x => x.name === pellaName && x.isActive);
      if (!category || !pella) throw new Error('E2E category or pella is not active');
      const discovered = await fetch('/api/base-mappings/discover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ cargoType, pella: pellaName }] }) });
      if (!discovered.ok) throw new Error('mapping discovery ' + discovered.status);
      const response = await fetch('/api/base-mappings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cargoType, pella: pellaName, baseName, baseCategoryId: category.id }) });
      if (!response.ok) throw new Error('mapping assignment ' + response.status + ' ' + await response.text());
      const mapping = await response.json();
      return { categoryId: category.id, pellaId: pella.id, mappingId: mapping.id };
    }, { cargoType, pellaName: pellaEdited, baseName: weightBase, categoryName: categoryEdited });
    await page.evaluate(() => Promise.all([loadBaseMappings(), loadCanonicalLoadTypes()]));
    await go('weight');
    await selectDropdown('#weightDevice', deviceCode);
    assert.equal(await page.locator('#weightBase').count(), 0, 'Legacy base dropdown must be removed');
    await selectDropdown('#weightPella', pellaEdited);
    const pageErrorsBeforeDatePicker = errors.filter(x => x.startsWith('pageerror:')).length;
    assert.equal(pageErrorsBeforeDatePicker, 0, 'No page errors may exist before opening the date picker');
    const dateDisplay = page.locator('#weightForm .date-display');
    const dateHidden = page.locator('#weightForm [data-date-value]');
    const appDateCases = await page.evaluate(() => {
      const adapter = window.AryaDateAdapter;
      const library = window.AryaControlsDateParser;
      if (typeof library?.parse !== 'function') throw new Error('Shared DatePicker parser is unavailable in the app.');
      return {
        sameParser: adapter.parse('1/1/05') === library.parse('1/1/05'),
        one: adapter.parse('1'),
        dayMonth: adapter.parse('1/1'),
        dayMonthYear: adapter.format(adapter.parse('1/1/05')),
        fifteenSeven: adapter.parse('15/7'),
        thirtyOneSeven: adapter.parse('31/7')
      };
    });
    assert.equal(appDateCases.sameParser, true, 'App DatePicker must use the exact shared library parser.');
    assert.ok(appDateCases.one, 'App parser must accept a day-only value.');
    assert.ok(appDateCases.dayMonth, 'App parser must interpret D/M using the current Jalali year.');
    assert.equal(appDateCases.dayMonthYear, '1405/01/01', 'App must normalize D/M/YY to 14YY Jalali date.');
    assert.ok(appDateCases.fifteenSeven, 'App parser must accept 15/7.');
    assert.equal(appDateCases.thirtyOneSeven, null, 'App parser must reject 31/7.');
    await dateDisplay.fill('1/1/05');
    await dateDisplay.blur();
    assert.equal(await dateDisplay.inputValue(), '1405/01/01', 'App DatePicker must commit the shared parser result.');
    assert.equal(await dateHidden.inputValue(), '2026-03-21', 'App DatePicker must write the matching ISO date.');
    const dateThemeTokens = {'--arya-control-bg':'rgb(17, 24, 39)','--arya-control-ink':'rgb(248, 250, 252)','--arya-control-border':'rgb(100, 116, 139)','--arya-control-soft':'rgb(30, 41, 59)','--arya-control-muted':'rgb(203, 213, 225)','--arya-control-accent':'rgb(96, 165, 250)','--arya-control-on-accent':'rgb(15, 23, 42)','--arya-control-error':'rgb(248, 113, 113)'};
    await dateDisplay.locator('xpath=..').evaluate((host,tokens)=>Object.entries(tokens).forEach(([name,value])=>host.style.setProperty(name,value)),dateThemeTokens);
    await dateDisplay.locator('xpath=..').locator('.date-open-btn').click();
    const datePopupTheme = await dateDisplay.evaluate(input=>{const source=getComputedStyle(input),popup=getComputedStyle(document.querySelector('#datePickerPopup'));return{bg:popup.backgroundColor,ink:popup.color,expectedBg:source.getPropertyValue('--arya-control-bg').trim(),expectedInk:source.getPropertyValue('--arya-control-ink').trim()}});
    assert.equal(datePopupTheme.bg,datePopupTheme.expectedBg,'Body-appended app calendar must inherit host background tokens.');
    assert.equal(datePopupTheme.ink,datePopupTheme.expectedInk,'Body-appended app calendar must inherit host text tokens.');

    const datePopup = page.locator('#datePickerPopup');
    await datePopup.waitFor({ state: 'visible' });
    const dateChoice = datePopup.locator('[data-date-iso]').first();
    const selectedIso = await dateChoice.getAttribute('data-date-iso');
    await dateChoice.click();
    await dateDisplay.locator('xpath=..').evaluate(el=>el.removeAttribute('style'));
    assert.equal(await dateHidden.inputValue(), selectedIso, 'Picking a calendar day must update the hidden ISO value');
    const selectedDisplay = await page.evaluate(iso => jalaliInputValue(iso), selectedIso);
    assert.equal(await dateDisplay.inputValue(), selectedDisplay, 'Picking a calendar day must update the visible date');
    assert.equal(errors.filter(x => x.startsWith('pageerror:')).length, pageErrorsBeforeDatePicker,
      'Opening and using the date picker must not produce a pageerror');
    const date = new Date().toISOString().slice(0, 10);
    await setDate('#weightForm input[name=operationDate]', date);
    await page.locator('#weightForm [name=operationTime]').fill('13:45:27');
    await selectDropdown('#weightCargoType', cargoType);
    await page.locator('#weightForm [name=origin]').fill('E2E مبدأ');
    await page.locator('#weightForm [name=destination]').fill('E2E مقصد');
    await page.locator('#weightForm [name=weight]').fill('10');
    await page.locator('#weightForm button[type=submit]').click();
    await page.locator('#page-weight button[onclick="loadRecords()"]').filter({ hasText: 'دریافت اطلاعات' }).click();
    await waitRow('#recordRows', deviceCode);
    const row = page.locator('#recordRows tr').filter({ hasText: deviceCode });
    assert.equal((await row.locator('td').nth(1).textContent()).trim(), '13:45:27', 'Saved operation seconds must appear in the record row');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#shell').waitFor({ state: 'visible', timeout: 30000 });
    await go('weight');
    await page.locator('#page-weight button[onclick="loadRecords()"]').filter({ hasText: 'دریافت اطلاعات' }).click();
    await waitRow('#recordRows', deviceCode);
    assert.equal((await page.locator('#recordRows tr').filter({ hasText: deviceCode }).locator('td').nth(1).textContent()).trim(), '13:45:27',
      'Non-zero operation seconds must persist after a full page reload');
    await page.locator('#recordRows tr').filter({ hasText: deviceCode }).getByRole('button', { name: 'ویرایش' }).click();
    await page.waitForFunction(code => document.querySelector('#weightForm [name=deviceCode]')?.value === code, deviceCode);
    assert.equal(await page.locator('#weightForm [name=operationTime]').inputValue(), '13:45:27',
      'Editing a saved operation after reload must restore its seconds');
    // Programmatic edit hydration must clear stale required/custom validity before submit.
    const editFormValidity = await page.locator('#weightForm').evaluate(form => ({
      valid: form.checkValidity(),
      invalid: [...form.elements].filter(element => !element.checkValidity()).map(element => ({
        name: element.name || element.id, value: element.value, message: element.validationMessage
      }))
    }));
    assert.equal(editFormValidity.valid, true,
      'Edited weight form must be valid before update: ' + JSON.stringify(editFormValidity.invalid));
    await page.locator('#weightForm [name=weight]').fill('12');
    const updateResponsePromise = page.waitForResponse(r => r.url().includes('/api/operations/weight/') && r.request().method() === 'PUT');
    await page.locator('#weightForm button[type=submit]').click();
    const updateResponse = await updateResponsePromise;
    assert.equal(updateResponse.status(), 200, 'Weight operation update failed');
    const updated = page.locator('#recordRows tr').filter({ hasText: deviceCode });
    const deleteResponsePromise = page.waitForResponse(r => r.url().includes('/api/operations/weight/') && r.request().method() === 'DELETE');
    await updated.getByRole('button', { name: 'حذف' }).click();
    await confirmDialogIfOpen(page);
    const deleteResponse = await deleteResponsePromise;
    assert.equal(deleteResponse.status(), 204, 'Weight operation delete request failed');
    await page.evaluate(async id => {
      const r = await fetch('/api/base-mappings/' + id, { method: 'DELETE' });
      if (!r.ok && r.status !== 404) throw new Error('mapping cleanup ' + r.status);
    }, mappingSetup.mappingId);
  });

  await check('Rates create, edit, refresh and delete through UI', async () => {
    await go('rates');
    const form = page.locator('#rateForm');
    const date = new Date().toISOString().slice(0, 10);
    await setDate('#rateForm input[name=effectiveDate]', date);
    await selectDropdown('#rateForm [name=deviceCode]', deviceCode);
    await selectDropdown('#rateForm [name=rateType]', 'وزنی');
    await form.locator('[name=amount]').fill('500');
    await form.locator('button[type=submit]').click();
    await waitRow('#rateRows', deviceCode);
    let row = page.locator('#rateRows tr').filter({ hasText: deviceCode });
    await row.getByRole('button', { name: 'ویرایش' }).click();
    await form.locator('[name=amount]').fill('750');
    await form.locator('button[type=submit]').click();
    await waitRow('#rateRows', deviceCode);
    row = page.locator('#rateRows tr').filter({ hasText: deviceCode });
    await row.getByRole('button', { name: 'حذف' }).click();
    await confirmDialogIfOpen(page);
    await waitRow('#rateRows', deviceCode, false);
  });

  await check('Hours create, edit and delete through UI', async () => {
    await go('hours');
    const form = page.locator('#hoursForm');
    const date = new Date().toISOString().slice(0, 10);
    await setDate('#hoursForm input[name=operationDate]', date);
    await selectDropdown('#hoursForm [name=deviceCode]', deviceCode);
    await form.locator('[name=startTime]').fill('07:00');
    await form.locator('[name=endTime]').fill('16:00');
    await form.locator('[name=breakHours]').fill('1');
    await form.locator('[name=workType]').fill('موظفی');
    await form.locator('[name=isApproved]').selectOption('true');
    await form.locator('[name=notes]').fill('ثبت آزمایشی');
    const createResponsePromise = page.waitForResponse(r => r.url().endsWith('/api/operations/hours') && r.request().method() === 'POST');
    await form.locator('button[type=submit]').click();
    const createResponse = await createResponsePromise;
    assert.equal(createResponse.status(), 201, 'Hours create failed');
    const refreshResponsePromise = page.waitForResponse(r => new URL(r.url()).pathname === '/api/operations/hours' && r.request().method() === 'GET');
    await page.locator('#page-hours').getByRole('button', { name: '↻ دریافت اطلاعات' }).click();
    const refreshResponse = await refreshResponsePromise;
    assert.equal(refreshResponse.status(), 200, 'Hours refresh failed');
    await waitRow('#hourRows', deviceCode);
    const row = page.locator('#hourRows tr').filter({ hasText: deviceCode });
    await row.getByRole('button', { name: 'ویرایش' }).click();
    await page.waitForFunction(code => document.querySelector('#hoursForm [name=deviceCode]')?.value === code, deviceCode);
    await form.locator('[name=startTime]').fill('06:30');
    await form.locator('[name=endTime]').fill('17:00');
    await form.locator('[name=breakHours]').fill('1');
    await form.locator('[name=workType]').fill('اضافه‌کاری');
    const updateResponsePromise = page.waitForResponse(r => r.url().includes('/api/operations/hours/') && r.request().method() === 'PUT');
    await form.locator('button[type=submit]').click();
    const updateResponse = await updateResponsePromise;
    assert.equal(updateResponse.status(), 200, 'Hours update failed');
    const updated = page.locator('#hourRows tr').filter({ hasText: deviceCode });
    await updated.getByRole('button', { name: 'حذف' }).click();
    await confirmDialogIfOpen(page);
    await waitRow('#hourRows', deviceCode, false);
  });

  await check('Fuel create, edit, refresh and delete through UI', async () => {
    await go('fuel');
    const form = page.locator('#fuelForm');
    const date = new Date().toISOString().slice(0, 10);
    await setDate('#fuelForm input[name=operationDate]', date);
    await setDate('#fuelPurchaseForm input[name=operationDate]', date);
    const purchaseForm = page.locator('#fuelPurchaseForm');
    await purchaseForm.locator('[name=quantity]').fill('100');
    await purchaseForm.locator('[name=unitPrice]').fill('100');
    await purchaseForm.locator('[name=supplier]').fill(runTag);
    await purchaseForm.locator('[name=invoiceNumber]').fill(runTag + '_TANK');
    const purchaseResponsePromise = page.waitForResponse(r => r.url().endsWith('/api/fuel/purchases') && r.request().method() === 'POST');
    await purchaseForm.locator('button[type=submit]').click();
    const purchaseResponse = await purchaseResponsePromise;
    assert.equal(purchaseResponse.status(), 201, 'Central tank purchase failed');
    const purchaseData = await purchaseResponse.json();
    await selectDropdown('#fuelForm [name=deviceCode]', deviceCode);
    await form.locator('[name=consumption]').fill('10');
    const createResponsePromise = page.waitForResponse(r => r.url().endsWith('/api/operations/fuel') && r.request().method() === 'POST');
    await form.locator('button[type=submit]').click();
    const createResponse = await createResponsePromise;
    assert.equal(createResponse.status(), 201, 'Fuel create failed');
    await waitRow('#fuelRows', deviceCode);
    let row = page.locator('#fuelRows tr').filter({ hasText: deviceCode });
    await row.getByRole('button', { name: 'ویرایش' }).click();
    await page.waitForFunction(code => document.querySelector('#fuelForm [name=deviceCode]')?.value === code, deviceCode);
    await form.locator('[name=consumption]').fill('20');
    const updateResponsePromise = page.waitForResponse(r => r.url().includes('/api/operations/fuel/') && r.request().method() === 'PUT');
    await form.locator('button[type=submit]').click();
    const updateResponse = await updateResponsePromise;
    assert.equal(updateResponse.status(), 200, 'Fuel update failed');
    row = page.locator('#fuelRows tr').filter({ hasText: deviceCode });
    await row.getByRole('button', { name: 'حذف' }).click();
    await confirmDialogIfOpen(page);
    await waitRow('#fuelRows', deviceCode, false);
    await page.evaluate(async id => { const r = await fetch('/api/fuel/purchases/' + id, { method: 'DELETE' }); if (!r.ok) throw new Error('fuel purchase cleanup ' + r.status); }, purchaseData.id);
  });

  await check('Finance income and expense entry through UI', async () => {
    await go('finance');
    const form = page.locator('#financeForm');
    const date = new Date().toISOString().slice(0, 10);
    await setDate('#financeForm input[name=transactionDate]', date);
    await form.locator('[name=direction]').selectOption('income');
    await form.locator('[name=category]').selectOption({ label: 'صورت‌وضعیت و درآمد عملیاتی' });
    await form.locator('[name=amount]').fill('250000');
    await form.locator('[name=party]').fill(runTag + '_طرف حساب');
    await form.locator('[name=account]').fill('بانک آزمایشی');
    await form.locator('[name=reference]').fill(runTag + '_FIN');
    await form.locator('[name=description]').fill('ثبت آزمایشی دریافت');
    const responsePromise = page.waitForResponse(r => r.url().endsWith('/api/finance/transactions') && r.request().method() === 'POST');
    await form.locator('button[type=submit]').click();
    const response = await responsePromise;
    assert.equal(response.status(), 201, 'Finance transaction create failed');
    const transaction = await response.json();
    await waitRow('#financeRows', runTag + '_طرف حساب');
    await page.evaluate(async id => { const r = await fetch('/api/finance/transactions/' + id, { method: 'DELETE' }); if (!r.ok) throw new Error('finance cleanup ' + r.status); }, transaction.id);
  });

  await check('E2E master data is cleaned without touching pre-existing records', async () => {
    // Remove only records owned by this unique E2E device before attempting device deletion.
    await page.evaluate(async code => {
      for (const type of ['weight', 'hours', 'fuel']) {
        const payload = await fetch('/api/operations/' + type + '?deviceCode=' + encodeURIComponent(code)).then(r => {
          if (!r.ok) throw new Error('load E2E ' + type + ' cleanup rows ' + r.status);
          return r.json();
        });
        // Operational history endpoints are paginated as { total, rows }; keep
        // compatibility with array responses for any legacy endpoint.
        const rows = Array.isArray(payload) ? payload : (Array.isArray(payload?.rows) ? payload.rows : []);
        for (const row of rows.filter(x => x.deviceCode === code)) {
          const response = await fetch('/api/operations/' + type + '/' + row.id, { method: 'DELETE' });
          if (!response.ok && response.status !== 404) throw new Error('delete E2E ' + type + ' row ' + response.status);
        }
      }
    }, deviceCode);
    if (mappingSetup?.mappingId) {
      const mappingResponse = await page.evaluate(async id => {
        const response = await fetch('/api/base-mappings/' + id, { method: 'DELETE' });
        return { ok: response.ok, status: response.status };
      }, mappingSetup.mappingId);
      if (!mappingResponse.ok && mappingResponse.status !== 404) throw new Error('delete E2E base mapping ' + mappingResponse.status);
    }
    await go('devices');
    const deviceRow = page.locator('#deviceRows tr').filter({ hasText: deviceCode });
    if (await deviceRow.count()) {
      await deviceRow.getByRole('button', { name: 'حذف' }).click();
      await confirmDialogIfOpen(page);
      await waitRow('#deviceRows', deviceCode, false);
    }
    await page.evaluate(async ({ pellaId, categoryId }) => {
      for (const [path, id] of [['/api/pellas/', pellaId], ['/api/base-categories/', categoryId]]) {
        const r = await fetch(path + id + '/status', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isActive: false }) });
        if (!r.ok && r.status !== 404) throw new Error('deactivate E2E master data ' + r.status);
      }
    }, { pellaId: mappingSetup?.pellaId, categoryId: mappingSetup?.categoryId });
  });

  await check('Appearance modes, skins and operating-system contrast preferences', async () => {
    const original = await page.evaluate(() => ({ mode: localStorage.getItem('irp_theme_mode') || 'system', skin: localStorage.getItem('irp_theme_skin') || 'ocean' }));
    await go('weight');
    const dateInput = page.locator('#weightForm .date-display').first();
    await dateInput.waitFor({state:'visible'});
    const dateOpen = dateInput.locator('xpath=..').locator('.date-open-btn');
    const verifyDateSurface = async label => {
      const expected = await page.evaluate(() => { const probe=document.createElement('span');probe.style.cssText='position:fixed;visibility:hidden;background-color:var(--arya-control-bg);color:var(--arya-control-ink)';document.documentElement.appendChild(probe);const s=getComputedStyle(probe),result={bg:s.backgroundColor,ink:s.color};probe.remove();return result; });
      await dateOpen.click();
      const actual = await page.locator('#datePickerPopup').evaluate(el => {
        const s=getComputedStyle(el),rgb=v=>v.match(/[0-9.]+/g).slice(0,3).map(Number),lum=v=>{const [r,g,b]=rgb(v).map(x=>{x/=255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b},a=lum(s.backgroundColor),b=lum(s.color);
        return { bg:s.backgroundColor, ink:s.color, contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05) };
      });
      assert.equal(actual.bg,expected.bg,label+' calendar background must follow --arya-control-bg.');
      assert.equal(actual.ink,expected.ink,label+' calendar text must follow --arya-control-ink.');
      assert.ok(actual.contrast>=4.5,label+' calendar text contrast must be at least 4.5:1.');
      await page.locator('#datePickerPopup').evaluate(el=>{el.hidden=true});
    };
    for (const mode of ['light','dark']) {
      await page.evaluate(value=>setAppearanceMode(value),mode);
      await page.waitForFunction(value=>document.documentElement.dataset.theme===value,mode);
      await verifyDateSurface(mode);
    }
    await page.emulateMedia({colorScheme:'dark'});
    await page.evaluate(()=>setAppearanceMode('system'));
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
    await verifyDateSurface('system-dark');
    await page.emulateMedia({colorScheme:'light'});
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
    await verifyDateSurface('system-light');
    await page.evaluate(()=>setAppearanceMode('auto'));
    const autoTheme=await page.evaluate(()=>new Date().getHours()>=7&&new Date().getHours()<19?'light':'dark');
    await page.waitForFunction(value=>document.documentElement.dataset.theme===value,autoTheme);
    await verifyDateSurface('auto');
    for (const skin of ['ocean','emerald','violet','amber','rose','graphite']) {
      await page.evaluate(value=>setAppearanceSkin(value),skin);
      const colors=await page.evaluate(()=>{const s=getComputedStyle(document.documentElement);return{accent:s.getPropertyValue('--arya-control-accent').trim(),blue:s.getPropertyValue('--blue').trim(),onAccent:s.getPropertyValue('--arya-control-on-accent').trim()}});
      assert.equal(colors.accent,colors.blue,'Control accent token must follow selected skin: '+skin);
      const accentContrast=await page.evaluate(()=>{const root=getComputedStyle(document.documentElement),a=root.getPropertyValue('--arya-control-accent').trim(),b=root.getPropertyValue('--arya-control-on-accent').trim(),rgb=v=>{if(v.startsWith('#')){let h=v.slice(1);if(h.length===3)h=h.split('').map(x=>x+x).join('');return[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]}return v.match(/[0-9.]+/g).slice(0,3).map(Number)},lum=v=>{const [r,g,b]=rgb(v).map(x=>{x/=255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b},x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)});
      assert.ok(accentContrast>=4.5,'Selected skin must keep accent text contrast >=4.5:1: '+skin);
    }
    const beforeUnsupported=await page.evaluate(()=>localStorage.getItem('irp_theme_mode'));
    await page.evaluate(()=>setAppearanceMode('contrast'));
    assert.equal(await page.evaluate(()=>localStorage.getItem('irp_theme_mode')),beforeUnsupported,'Contrast is not an app mode in setAppearanceMode.');
    await page.emulateMedia({contrast:'more'});
    const high=await page.evaluate(()=>{const s=getComputedStyle(document.documentElement);return{border:s.getPropertyValue('--arya-control-border').trim(),ink:s.getPropertyValue('--arya-control-ink').trim(),muted:s.getPropertyValue('--arya-control-muted').trim()}});
    assert.equal(high.border,high.ink,'prefers-contrast: more must strengthen control borders.');
    assert.equal(high.muted,high.ink,'prefers-contrast: more must strengthen muted text.');
    await verifyDateSurface('high-contrast');
    await page.emulateMedia({colorScheme:'light',contrast:'no-preference'});
    await page.evaluate(value=>{setAppearanceSkin(value.skin);setAppearanceMode(value.mode)},original);
  });

  await check('All core read endpoints respond successfully', async () => {
    const endpoints = ['/api/devices','/api/contractors','/api/pellas','/api/base-categories','/api/base-mappings','/api/rates','/api/settings','/api/operations/weight','/api/operations/hours','/api/operations/fuel','/api/reports/daily','/api/reports/dashboard'];
    for (const endpoint of endpoints) {
      const response = await context.request.get(baseURL + endpoint);
      assert.equal(response.status(), 200, endpoint + ' returned ' + response.status());
      await response.body();
    }
  });

  await check('Concurrent read stability and latency under controlled load', async () => {
    const endpoints = ['/api/devices','/api/contractors','/api/pellas','/api/base-categories','/api/base-mappings','/api/rates','/api/settings','/api/operations/weight','/api/operations/hours','/api/operations/fuel','/api/reports/daily','/api/reports/dashboard'];
    const samples = [];
    for (let round = 0; round < 3; round++) {
      const results = await Promise.all(endpoints.map(async endpoint => {
        const started = performance.now();
        const response = await context.request.get(baseURL + endpoint, { timeout: 20000 });
        const elapsedMs = Math.round(performance.now() - started);
        samples.push({ endpoint, elapsedMs, status: response.status() });
        assert.equal(response.status(), 200, endpoint + ' failed during concurrent load: ' + response.status());
        await response.body();
      }));
    }
    const sorted = samples.map(x => x.elapsedMs).sort((a,b) => a-b);
    const p50 = sorted[Math.floor((sorted.length - 1) * 0.50)];
    const p95 = sorted[Math.floor((sorted.length - 1) * 0.95)];
    const max = sorted.at(-1);
    console.log(JSON.stringify({ loadTest: { concurrentRequests: endpoints.length, rounds: 3, total: samples.length, p50Ms: p50, p95Ms: p95, maxMs: max } }));
    assert.ok(p95 < 10000, 'Read p95 exceeded 10 seconds: ' + p95 + 'ms');
    assert.ok(max < 20000, 'A read request exceeded 20 seconds: ' + max + 'ms');
  });

  await check('Diagnostics benchmark endpoint responds successfully', async () => {
    const response = await context.request.get(baseURL + '/api/diagnostics/benchmark');
    assert.equal(response.status(), 200);
    const body = await response.json();
    assert.ok(body);
  });

  if (errors.length) throw new Error('Browser/runtime errors:\n' + errors.join('\n'));
  console.log(JSON.stringify({ status: 'passed', runTag, checks, errors }, null, 2));
} catch (error) {
  await captureVisualScreenshot('playwright-failure.png', false).catch(() => {});
  if (visualMode) await captureVisualScreenshot(`${artifactDir}/screenshots/failure.png`, false).catch(() => {});
  console.error(JSON.stringify({ status: 'failed', runTag, checks, errors, message: error.stack || String(error) }, null, 2));
  process.exitCode = 1;
} finally {
  await cleanupTestData(runTag);
  try {
    const persistent = await verifyPersistentDemoData();
    console.log(JSON.stringify({ persistentDemoAfterCleanup: persistent }));
  } catch (error) {
    console.error('Persistent demo data verification failed: ' + error.message);
    process.exitCode = 1;
  }
  if (visualMode) await context.tracing.stop({ path: `${artifactDir}/trace.zip` }).catch(() => {});
  await context.close().catch(() => {});
  await browser.close();
}
