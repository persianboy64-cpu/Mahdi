import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const baselineSha = 'ff5670ba3b9b01b3be10177357b02019cc9ffe34';
const webRoot = 'IRP-V1/src/IRP.Api/wwwroot';
const controlsPath = webRoot + '/controls';
const artifactRoot = resolve('artifacts/date-visual');
const beforeDir = join(artifactRoot, 'before');
const afterDir = join(artifactRoot, 'after');
mkdirSync(beforeDir, { recursive: true });
mkdirSync(afterDir, { recursive: true });

function gitShow(path) {
  try {
    execFileSync('git', ['cat-file', '-e', baselineSha + '^{commit}'], { stdio: 'ignore' });
  } catch {
    execFileSync('git', ['fetch', '--no-tags', 'origin', baselineSha], { stdio: 'inherit' });
  }
  return execFileSync('git', ['show', baselineSha + ':' + path], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}
function dateTags(html) {
  return [...html.matchAll(/<input\b(?=[^>]*\bclass=["'][^"']*\bdate-display\b[^"']*["'])[^>]*>/gi)].map(x => x[0]);
}
function attr(tag, name) {
  for (const match of tag.matchAll(/\b([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    if (match[1].toLowerCase() === String(name).toLowerCase()) return match[2] ?? match[3] ?? '';
  }
  return '';
}
function makeFields(tags) {
  return tags.map((tag, index) => {
    const id = attr(tag, 'id') || ('date-field-' + index);
    const key = attr(tag, 'data-date-key') || id;
    const clean = tag.replace(/\svalue=(["']).*?\1/i, '');
    return '<div class="field"><label for="' + id + '">' + id + '</label><span class="date-control">' +
      clean + '<input type="hidden" data-date-value="' + key + '" value=""></span></div>';
  }).join('\n');
}
function fileUrl(path) { return pathToFileURL(resolve(path)).href; }

const beforeIndex = gitShow(webRoot + '/index.html');
const afterIndex = readFileSync(webRoot + '/index.html', 'utf8');
const beforeTags = dateTags(beforeIndex);
const afterTags = dateTags(afterIndex);
assert.equal(beforeTags.length, 19, 'Baseline must contain all 19 date fields.');
assert.equal(afterTags.length, 19, 'Updated page must contain all 19 date fields.');

const beforeDate = gitShow(controlsPath + '/date.js');
const beforeExtended = gitShow(controlsPath + '/controls-extended.css');
const beforeDatePath = join(beforeDir, 'date.js');
writeFileSync(beforeDatePath, beforeDate, 'utf8');

const corePath = resolve(controlsPath + '/core.js');
const textboxPath = resolve(controlsPath + '/textbox.js');
const currentDatePath = resolve(controlsPath + '/date.js');
const controlsCssPath = resolve(controlsPath + '/controls.css');
const appCssPath = resolve(webRoot + '/css/arya-app.css');
const currentExtended = readFileSync(controlsPath + '/controls-extended.css', 'utf8');

function pageHtml(mode, tags, extendedCss) {
  const scripts = mode === 'before'
    ? '<script src="' + fileUrl(corePath) + '"></script><script src="' + fileUrl(beforeDatePath) + '"></script>'
    : '<script src="' + fileUrl(corePath) + '"></script><script src="' + fileUrl(textboxPath) + '"></script><script src="' + fileUrl(currentDatePath) + '"></script>';
  const context = mode === 'before'
    ? 'const context={mark:"data-arya-modern",dispatch:(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true})),createClearButton:Core.createClearButton,attachMessage:Core.attachMessage,formatDigits:Core.formatDigits,getDateAdapter:()=>null};'
    : 'const context={dispatch:(el,type)=>el.dispatchEvent(new Event(type,{bubbles:true})),formatDigits:Core.formatDigits,getDateAdapter:()=>null};';
  const init = '<script>' +
    'const Core=window.AryaControlsCore;' + context +
    'const enhance=window.AryaControlModules.date(context);' +
    'const iso=window.AryaControlsDateParser.parse("15/1/1405");' +
    'document.querySelectorAll(".date-display").forEach(el=>{' +
      'el.value="1405/01/15";' +
      'const hidden=[...document.querySelectorAll("[data-date-value]")].find(x=>x.dataset.dateValue===el.dataset.dateKey);' +
      'if(hidden)hidden.value=iso;' +
      'enhance(el);' +
    '});window.__dateReady=true;' +
    '</script>';
  const fields = makeFields(tags);
  return '<!doctype html><html lang="fa" dir="rtl" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<link rel="stylesheet" href="' + fileUrl(appCssPath) + '">' +
    '<link rel="stylesheet" href="' + fileUrl(controlsCssPath) + '">' +
    '<style>' + extendedCss + '</style>' +
    '<style>body{margin:0;padding:12px;font-family:Tahoma,Arial,sans-serif}.form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.field{display:grid;gap:7px;min-width:0}.field label{font-size:12px;color:var(--arya-control-ink)}@media(max-width:600px){.form-grid{grid-template-columns:minmax(0,1fr)}}</style>' +
    '</head><body class="irp-form-base"><main class="form-grid">' + fields + '</main>' + scripts + init + '</body></html>';
}

const beforeHtml = join(beforeDir, 'all-date-fields.html');
const afterHtml = join(afterDir, 'all-date-fields.html');
writeFileSync(beforeHtml, pageHtml('before', beforeTags, beforeExtended), 'utf8');
writeFileSync(afterHtml, pageHtml('after', afterTags, currentExtended), 'utf8');

const browser = await chromium.launch({ headless: true });
try {
  const metricSets = { before: {}, after: {} };
  for (const mode of ['before', 'after']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(fileUrl(mode === 'before' ? beforeHtml : afterHtml));
    await page.waitForFunction(() => window.__dateReady === true);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [390, 1280]) {
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 1000 });
        await page.emulateMedia({ colorScheme: theme });
        await page.evaluate(value => {
          document.documentElement.dataset.theme = value;
          document.documentElement.style.colorScheme = value;
        }, theme);
        await page.waitForTimeout(80);
        for (let i = 0; i < 19; i++) {
          const field = page.locator('.field').nth(i);
          const id = await field.locator('input.date-display').getAttribute('id');
          const safeId = (id || String(i)).replace(/[^a-zA-Z0-9_-]/g, '_');
          const folder = join(mode === 'before' ? beforeDir : afterDir, theme + '-' + width);
          mkdirSync(folder, { recursive: true });
          await field.screenshot({ path: join(folder, safeId + '.png'), animations: 'disabled' });
          const metric = await field.evaluate(el => {
            const input = el.querySelector('input.date-display');
            const host = input.closest('.arya-modern-field') || input.parentElement;
            const trigger = el.querySelector('.arya-date-trigger');
            const clear = el.querySelector('.arya-clear');
            const hostRect = host.getBoundingClientRect();
            const tr = trigger?.getBoundingClientRect();
            const cr = clear?.getBoundingClientRect();
            const hs = getComputedStyle(host);
            const ins = getComputedStyle(input);
            const round = value => Math.round(value * 10) / 10;
            return {
              width: round(hostRect.width), height: round(hostRect.height),
              borderColor: hs.borderTopColor, borderRadius: hs.borderTopLeftRadius,
              background: hs.backgroundColor, inputHeight: round(input.getBoundingClientRect().height),
              textAlign: ins.textAlign, direction: ins.direction, fontSize: ins.fontSize,
              triggerX: tr ? round(tr.left - hostRect.left) : null,
              triggerWidth: tr ? round(tr.width) : null,
              clearX: cr ? round(cr.left - hostRect.left) : null,
              clearWidth: cr ? round(cr.width) : null
            };
          });
          metricSets[mode][theme + '-' + width + '-' + i] = metric;
        }
      }
    }
    await page.close();
    assert.deepEqual(errors, [], mode + ' DatePicker visual page must have no runtime errors.');
  }
  for (const theme of ['light', 'dark']) {
    for (const width of [390, 1280]) {
      for (let i = 0; i < 19; i++) {
        const key = theme + '-' + width + '-' + i;
        const before = metricSets.before[key], after = metricSets.after[key];
        assert.ok(Math.abs(before.width - after.width) <= 1, key + ' control width changed.');
        assert.ok(Math.abs(before.height - after.height) <= 1, key + ' control height changed.');
        assert.equal(after.borderColor, before.borderColor, key + ' border color changed.');
        assert.equal(after.borderRadius, before.borderRadius, key + ' border radius changed.');
        assert.equal(after.background, before.background, key + ' background changed.');
        assert.equal(after.textAlign, before.textAlign, key + ' text alignment changed.');
        assert.equal(after.direction, before.direction, key + ' text direction changed.');
        assert.equal(after.fontSize, before.fontSize, key + ' font size changed.');
        assert.ok(Math.abs((before.triggerX ?? 0) - (after.triggerX ?? 0)) <= 3, key + ' calendar button moved.');
        assert.ok(Math.abs((before.clearX ?? 0) - (after.clearX ?? 0)) <= 3, key + ' clear button moved.');
        assert.ok(Math.abs((before.triggerWidth ?? 0) - (after.triggerWidth ?? 0)) <= 1, key + ' calendar button size changed.');
        assert.ok(Math.abs((before.clearWidth ?? 0) - (after.clearWidth ?? 0)) <= 1, key + ' clear button size changed.');
      }
    }
  }
  writeFileSync(join(artifactRoot, 'metrics.json'), JSON.stringify(metricSets, null, 2), 'utf8');

  const diagnosticPath = resolve('IRP-V1/controls/portable/datepicker-mobile-diagnostic.html');
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(fileUrl(diagnosticPath));
  await page.waitForFunction(() => window.__diagnosticReady === true);
  const input = page.locator('#diag-date');
  const hidden = page.locator('[data-date-value="diagDate"]');
  const required = page.locator('#diag-required');
  const requiredHidden = page.locator('[data-date-value="diagRequired"]');
  assert.equal(await input.getAttribute('readonly'), null, 'Date input must be editable.');
  assert.ok(await input.evaluate(el => !!el.closest('.arya-modern-field')?.querySelector('.arya-textbox-adornment-start .arya-date-trigger')), 'RTL calendar action must use the TextBox start adornment slot.');
  assert.ok(await input.evaluate(el => !!el.closest('.arya-modern-field')?.querySelector('.arya-clear')), 'Clear button must come from the TextBox base.');
  assert.notEqual(await required.getAttribute('aria-invalid'), 'true', 'Untouched required date must not show an error.');

  await required.focus();
  await required.press('Tab');
  assert.notEqual(await required.getAttribute('aria-invalid'), 'true', 'Required validation must wait until user interaction.');

  await hidden.evaluate(el => { el.__changeCount = 0; el.addEventListener('change', () => el.__changeCount++); });
  for (const raw of ['۱', '1', '1/1', '1/1/05', '15/7', '14050710']) {
    await input.fill(raw);
    const expected = await page.evaluate(value => window.AryaControlsDateParser.parse(value), raw);
    assert.ok(expected, 'Quick-entry sample must parse: ' + raw);
    assert.equal(await input.inputValue(), raw, 'Typed date text must remain unchanged until commit: ' + raw);
    await input.press('Tab');
    await page.waitForFunction(value => document.querySelector('[data-date-value="diagDate"]').value === value, expected);
    assert.equal(await hidden.inputValue(), expected, 'Hidden ISO value mismatch for ' + raw);
    assert.match(await input.inputValue(), /^\d{4}\/\d{2}\/\d{2}$/, 'Visible value must be canonical after ' + raw);
    assert.equal(await hidden.evaluate(el => el.__changeCount), 1, 'Hidden ISO change must fire exactly once for ' + raw);
    await input.fill('');
    await input.press('Tab');
    await hidden.evaluate(el => { el.__changeCount = 0; });
  }

  await input.fill('31/7');
  await input.press('Tab');
  assert.equal(await page.evaluate(() => window.AryaControlsDateParser.parse('31/7')), null, '31/7 must be rejected.');
  assert.equal(await input.getAttribute('aria-invalid'), 'true', 'Invalid date must be reported by the TextBox base.');
  assert.equal(await hidden.inputValue(), '', 'Invalid date must not write an ISO value.');

  await required.fill('1');
  await required.press('Tab');
  await required.evaluate(el => el.closest('.arya-modern-field').querySelector('.arya-clear').click());
  assert.equal(await required.inputValue(), '', 'Base clear action must clear the date input.');
  assert.equal(await requiredHidden.inputValue(), '', 'Base clear action must clear the hidden ISO value.');
  assert.equal(await required.getAttribute('aria-invalid'), 'true', 'Clearing a required field after interaction must show the required error.');

  await page.locator('#open-calendar').click();
  await page.waitForSelector('.arya-date-popup');
  assert.ok(await page.locator('.arya-date-popup').isVisible(), 'Calendar popup must open from the TextBox adornment.');

  await input.evaluate(el => window.AryaControls.textbox.init(el).update({ disabled: true }));
  await page.waitForFunction(() => {
    const host = document.querySelector('#diag-date').closest('.arya-modern-field');
    return host.querySelector('.arya-date-trigger').disabled && host.querySelector('.arya-clear').disabled;
  });
  await input.evaluate(el => window.AryaControls.textbox.init(el).update({ disabled: false }));

  const switched = await page.evaluate(() => {
    const probe = document.createElement('input');
    document.body.appendChild(probe);
    const api = window.AryaControls.textbox.init(probe, { type: 'text' });
    api.set('not a date');
    api.update({ type: 'date' });
    const value = probe.value;
    api.destroy();
    probe.remove();
    return value;
  });
  assert.equal(switched, '', 'Switching to an incompatible date type must clear the value.');

  const hostile = await input.evaluate(el => {
    const host = el.closest('.arya-modern-field');
    const trigger = host.querySelector('.arya-date-trigger');
    const clear = host.querySelector('.arya-clear');
    const rect = host.getBoundingClientRect();
    return {
      hostHeight: rect.height,
      inputHeight: el.getBoundingClientRect().height,
      inputBorder: getComputedStyle(el).borderTopWidth,
      inputBackground: getComputedStyle(el).backgroundColor,
      triggerWidth: trigger.getBoundingClientRect().width,
      clearWidth: clear.getBoundingClientRect().width,
      triggerStyle: { width: getComputedStyle(trigger).width, minWidth: getComputedStyle(trigger).minWidth, flex: getComputedStyle(trigger).flex, padding: getComputedStyle(trigger).padding },
      clearStyle: { width: getComputedStyle(clear).width, minWidth: getComputedStyle(clear).minWidth, maxWidth: getComputedStyle(clear).maxWidth, flex: getComputedStyle(clear).flex, padding: getComputedStyle(clear).padding, boxSizing: getComputedStyle(clear).boxSizing, margin: getComputedStyle(clear).margin, transform: getComputedStyle(clear).transform, position: getComputedStyle(clear).position, display: getComputedStyle(clear).display },
      clearClass: clear.className,
      clearPlacement: clear.dataset.aryaClearPlacement || '',
      clearInlineStyle: clear.getAttribute('style') || '',
      matchedPaddingRules: (() => { const found=[]; const scan=rules=>{for(const rule of rules){if(rule.selectorText&&rule.style&&rule.style.getPropertyValue('padding')){try{if(clear.matches(rule.selectorText))found.push({selector:rule.selectorText,padding:rule.style.getPropertyValue('padding'),important:rule.style.getPropertyPriority('padding')});}catch{}}if(rule.cssRules)scan(rule.cssRules);}};for(const sheet of document.styleSheets){try{scan(sheet.cssRules);}catch{}}return found;})(),
      triggerParent: trigger.parentElement?.className || '',
      clearParent: clear.parentElement?.className || ''
    };
  });
  console.log('DIAG hostile TextBox adornments ' + JSON.stringify(hostile));
  assert.ok(hostile.hostHeight <= 42, 'Hostile CSS must not inflate the TextBox frame.');
  assert.ok(hostile.inputHeight <= 40, 'Hostile CSS must not inflate the date input.');
  assert.equal(hostile.inputBorder, '0px', 'Hostile host border must not replace the TextBox input border.');
  assert.notEqual(hostile.inputBackground, 'rgb(255, 0, 255)', 'Hostile host background must not replace the TextBox input background.');
  assert.ok(hostile.triggerWidth <= 32 && hostile.clearWidth <= 32, 'Hostile CSS must not resize TextBox adornments: ' + JSON.stringify(hostile));
  assert.deepEqual(errors, [], 'Standalone hostile-host page must have no runtime errors.');
  await page.screenshot({ path: join(artifactRoot, 'hostile-host-390.png'), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: join(artifactRoot, 'hostile-host-1280.png'), fullPage: true });
  console.log('PASS DatePicker: 19 fields, 152 before/after screenshots, 390/1280 light/dark geometry, quick entry, ISO once, required deferral, clear, disabled, type switch and hostile host CSS.');
} finally {
  await browser.close();
}
