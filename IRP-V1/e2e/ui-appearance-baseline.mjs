import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { PNG } from 'pngjs';

const baselineSha = 'cf017994454d26c1a051cea4c26b17816334ea66';
const baseUrl = String(process.env.IRP_BASE_URL || '').replace(/\/+$/, '');
if (!baseUrl) throw new Error('IRP_BASE_URL is required for the cf01799 appearance comparison.');
const repoRoot = process.cwd();
const webRoot = 'IRP-V1/src/IRP.Api/wwwroot';
const output = resolve('artifacts/ui-appearance');
mkdirSync(output, { recursive: true });

function ensureBaseline() {
  try {
    execFileSync('git', ['cat-file', '-e', baselineSha + '^{commit}'], { stdio: 'ignore' });
  } catch {
    execFileSync('git', ['fetch', '--no-tags', 'origin', baselineSha], { stdio: 'inherit' });
  }
}
function gitShow(path) {
  execFileSync('git', ['cat-file', '-e', baselineSha + ':' + path], { stdio: 'ignore' });
  return execFileSync('git', ['show', baselineSha + ':' + path], { maxBuffer: 32 * 1024 * 1024 });
}
function mime(path) {
  const ext = extname(path).toLowerCase();
  return ({ '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' })[ext] || 'application/octet-stream';
}
ensureBaseline();

const changedPaths = execFileSync('git', ['diff', '--name-only', baselineSha, 'HEAD'], { encoding: 'utf8' })
  .split(/\r?\n/).filter(Boolean);
const baselinePaths = new Set(changedPaths.filter(path =>
  path.startsWith(webRoot + '/') && /\.(?:html|js|css|json|svg|webmanifest)$/i.test(path)
));
for (const path of [
  webRoot + '/index.html',
  webRoot + '/js/arya-module-loader.js',
  webRoot + '/modules/manifest.json'
]) baselinePaths.add(path);

const baselineAssets = new Map();
for (const path of baselinePaths) {
  try {
    const bytes = gitShow(path);
    const relative = path.slice(webRoot.length + 1).replace(/\\/g, '/');
    baselineAssets.set('/' + relative, bytes);
    if (relative === 'index.html') baselineAssets.set('/', bytes);
  } catch {}
}
if (!baselineAssets.has('/') || !baselineAssets.has('/modules/manifest.json')) {
  throw new Error('Could not construct the cf01799 frontend snapshot from Git history.');
}

const currentIndex = readFileSync(resolve(webRoot, 'index.html'), 'utf8');
const currentManifest = JSON.parse(readFileSync(resolve(webRoot, 'modules/manifest.json'), 'utf8'));
const remoteIndex = await fetch(baseUrl + '/index.html', { cache: 'no-store' }).then(response => {
  if (!response.ok) throw new Error('Preview index is unavailable: HTTP ' + response.status);
  return response.text();
});
const remoteManifest = await fetch(baseUrl + '/modules/manifest.json?v=' + currentManifest.version, { cache: 'no-store' }).then(response => {
  if (!response.ok) throw new Error('Preview module manifest is unavailable: HTTP ' + response.status);
  return response.text();
});
const loaderMatch = currentIndex.match(/arya-module-loader\.js\?v=([^"'\s]+)/);
if (!loaderMatch || !remoteIndex.includes('arya-module-loader.js?v=' + loaderMatch[1]) ||
    !remoteManifest.includes('"version": "' + currentManifest.version + '"')) {
  throw new Error('PREVIEW_DEPLOYMENT_MISMATCH: the Render preview does not serve the current branch frontend assets; deploy the branch to the preview host before visual comparison.');
}

const origin = new URL(baseUrl).origin;
const browser = await chromium.launch({ headless: true });
const pages = {};
const pageErrors = { before: [], after: [] };
try {
  const beforeContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  const afterContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  const before = await beforeContext.newPage();
  const after = await afterContext.newPage();
  pages.before = before;
  pages.after = after;
  before.on('pageerror', error => pageErrors.before.push(error.message));
  after.on('pageerror', error => pageErrors.after.push(error.message));

  await before.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) {
      const body = baselineAssets.get(url.pathname);
      if (body) return route.fulfill({ status: 200, contentType: mime(url.pathname), body });
    }
    return route.continue();
  });

  const appUrl = baseUrl + '/index.html';
  await Promise.all([
    before.goto(appUrl, { waitUntil: 'domcontentloaded' }),
    after.goto(appUrl, { waitUntil: 'domcontentloaded' })
  ]);
  await Promise.all([
    before.locator('#page-weight').waitFor({ state: 'attached', timeout: 30000 }),
    after.locator('#page-weight').waitFor({ state: 'attached', timeout: 30000 })
  ]);
  await Promise.all([
    before.evaluate(() => document.fonts.ready),
    after.evaluate(() => document.fonts.ready)
  ]);

  const results = [];
  const failures = [];
  const pagesToCompare = ['weight', 'hours', 'fuel', 'finance', 'devices'];
  for (const pageName of pagesToCompare) {
    for (const page of [before, after]) {
      await page.evaluate(name => {
        if (typeof go !== 'function') throw new Error('Application page navigation function is unavailable.');
        go(name);
        document.querySelectorAll('.table-wrap').forEach(element => { element.style.display = 'none'; });
        document.activeElement?.blur();
        window.scrollTo(0, 0);
      }, pageName);
      await page.locator('#page-' + pageName).waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForLoadState('networkidle', { timeout: 20000 });
      await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
      await page.waitForTimeout(180);
    }

    for (const width of [390, 1280]) {
      for (const mode of ['light', 'dark']) {
        for (const page of [before, after]) {
          await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          await page.evaluate(value => {
            document.documentElement.dataset.theme = value;
            document.activeElement?.blur();
            window.scrollTo(0, 0);
          }, mode);
          await page.waitForTimeout(250);
        }
        const readAppearance = page => page.evaluate(({name, mode}) => {
          const root = document.querySelector('#page-' + name);
          const dateShell = root.querySelector('.date-control.irp-date-control') || root.querySelector('.date-control');
          const borderTarget = dateShell || root.querySelector('.arya-modern-time > .arya-modern-field') || root.querySelector('.arya-modern-field');
          const plusColors = [...document.querySelectorAll('button')].filter(button => button.textContent.trim() === '+' && !button.matches('.mc-control-add.mc-v2-combo-action, .arya-text-add'))
            .map(button => ({ className: button.className, label: button.getAttribute('aria-label') || '', color: getComputedStyle(button).color }));
          const headerButton = document.querySelector('.mobile-menu');
          const submitButton = root.querySelector('#weightForm button[type="submit"]');
          const submitStyle = submitButton ? getComputedStyle(submitButton) : null;
          const addButton = root.querySelector('.mc-control-entry .mc-control-add.mc-v2-combo-action, .arya-modern-field .arya-text-add');
          const addStyle = addButton ? getComputedStyle(addButton) : null;
          const timeField = root.querySelector('.mc-modern-time > .mc-modern-field, .arya-modern-time > .arya-modern-field');
          const timeTrigger = root.querySelector('.mc-modern-time .mc-time-trigger, .arya-modern-time .arya-time-trigger');
          const border = borderTarget ? getComputedStyle(borderTarget) : null;
          const buttonStyle = headerButton ? getComputedStyle(headerButton) : null;
          const timeStyle = timeField ? getComputedStyle(timeField) : null;
          return { borderColor: border?.borderTopColor || null,
            dateShellHeight: dateShell ? dateShell.getBoundingClientRect().height : null,
            dateShellHeights: [...root.querySelectorAll('.date-control')].map(node => node.getBoundingClientRect().height),
            dateShellMetrics: [...root.querySelectorAll('.date-control')].map(node => { const rect = node.getBoundingClientRect(); return { top: Math.round(rect.top), height: rect.height }; }),
            plusColors,
            buttonFontWeight: buttonStyle?.fontWeight || null,
            buttonFontSize: buttonStyle?.fontSize || null,
            submitButtonFontWeight: submitStyle?.fontWeight || null,
            submitButtonFontSize: submitStyle?.fontSize || null,
            plusButtonColor: addStyle?.color || null,
            timeShell: timeField ? { height: timeField.getBoundingClientRect().height,
              borderColor: timeStyle.borderTopColor, backgroundColor: timeStyle.backgroundColor,
              fieldColor: timeStyle.color, triggerColor: timeTrigger ? getComputedStyle(timeTrigger).color : null,
              expectedBackground: mode === 'dark' ? 'rgb(27, 39, 56)' : 'rgb(255, 255, 255)' } : null,
            pageHeight: root.scrollHeight, documentHeight: document.documentElement.scrollHeight,
            fields: [...root.querySelectorAll('.field')].map((node,index) => { const r=node.getBoundingClientRect(), child=node.firstElementChild, cr=child?.getBoundingClientRect(); return {index,label:node.querySelector('label')?.textContent?.trim()||'',childClass:typeof child?.className==='string'?child.className:'',top:Math.round(r.top),height:r.height,childTop:cr?Math.round(cr.top):null,childHeight:cr?.height??null}; }),
            rootChildren: [...root.children].map((node,index) => { const r=node.getBoundingClientRect(); return {index,tag:node.tagName,id:node.id,className:typeof node.className==='string'?node.className:'',top:Math.round(r.top),height:r.height}; }) };
        }, { name: pageName, mode });
        for (const page of [before, after]) {
          await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); window.scrollTo(0, 0); });
          await page.mouse.move(0, 0);
        }
        for (const page of [before, after]) {
          await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); window.scrollTo(0, 0); });
          await page.mouse.move(-10, -10);
        }
        const key = pageName + '-' + width + '-' + mode;
        const beforeAppearance = await readAppearance(before);
        const afterAppearance = await readAppearance(after);
        if (mode !== 'light') assert.equal(afterAppearance.borderColor, beforeAppearance.borderColor, key + ' non-light computed field border must match cf01799.');
        if (mode === 'light') {
          assert.equal(afterAppearance.borderColor, 'rgb(208, 213, 221)', key + ' light field border must be #d0d5dd.');
          assert.equal(afterAppearance.dateShellHeights.length, beforeAppearance.dateShellHeights.length, key + ' date control count must match cf01799.');
          if (beforeAppearance.dateShellHeight === null) {
            assert.equal(afterAppearance.dateShellHeight, null, key + ' page without a date control must remain without one.');
          } else {
            assert.equal(afterAppearance.dateShellHeight, 38, key + ' light date shell height must match cf01799 at 38px.');
          }
          assert.ok(afterAppearance.dateShellHeights.every(height => height === 38), key + ' every rendered light date field must match cf01799 at 38px.');
          if (afterAppearance.plusButtonColor) assert.equal(afterAppearance.plusButtonColor, 'rgb(37, 99, 235)', key + ' ComboBox add action must use accent blue.');
        } else {
          assert.equal(afterAppearance.borderColor, beforeAppearance.borderColor, key + ' non-light border must match cf01799.');
          assert.deepEqual(afterAppearance.dateShellHeights, beforeAppearance.dateShellHeights, key + ' non-light date field heights must match cf01799.');
        }
        assert.equal(afterAppearance.buttonFontWeight, '400', key + ' mobile menu font weight must be 400.');
        assert.equal(afterAppearance.buttonFontSize, '14px', key + ' mobile menu font size must be 14px.');
        assert.deepEqual(afterAppearance.plusColors, beforeAppearance.plusColors, key + ' every plus button color must match cf01799.');
        if (mode !== 'light') assert.equal(afterAppearance.dateShellHeight, beforeAppearance.dateShellHeight, key + ' non-light date shell height must match cf01799.');
        const dateHeightDelta = mode === 'light' ? (() => { const rowDeltas = new Map(); afterAppearance.dateShellMetrics.forEach((metric, index) => { const beforeMetric = beforeAppearance.dateShellMetrics[index]; if (beforeMetric && beforeMetric.height > 0 && metric.height > 0) { const row = beforeMetric.top; rowDeltas.set(row, Math.max(rowDeltas.get(row) || 0, metric.height - beforeMetric.height)); } }); return [...rowDeltas.values()].reduce((sum, delta) => sum + delta, 0); })() : 0;
        if (afterAppearance.pageHeight !== beforeAppearance.pageHeight + dateHeightDelta) console.log('M0_LAYOUT_DIAGNOSTIC', JSON.stringify({ key, before: beforeAppearance, after: afterAppearance, dateHeightDelta }));
        assert.equal(afterAppearance.pageHeight, beforeAppearance.pageHeight + dateHeightDelta, key + ' page height must match cf01799 plus exact approved date-field height changes.');
        assert.equal(afterAppearance.documentHeight, beforeAppearance.documentHeight + dateHeightDelta, key + ' document height must match cf01799 plus exact approved date-field height changes.');
        const appearanceDifferences = Object.fromEntries(Object.keys(beforeAppearance).filter(name => name !== 'timeShell' && !(mode === 'light' && ['borderColor','dateShellHeight','dateShellHeights'].includes(name)))
          .filter(name => JSON.stringify(beforeAppearance[name]) !== JSON.stringify(afterAppearance[name]))
          .map(name => [name, { baseline: beforeAppearance[name], current: afterAppearance[name] }]));
        const timeShell = afterAppearance.timeShell;
        const timeShellDifferences = timeShell ? {
          height: timeShell.height === 38 ? null : { expected: 38, actual: timeShell.height },
          borderColor: timeShell.borderColor === afterAppearance.borderColor ? null : { expected: afterAppearance.borderColor, actual: timeShell.borderColor },
          backgroundColor: timeShell.backgroundColor === timeShell.expectedBackground ? null : { expected: timeShell.expectedBackground, actual: timeShell.backgroundColor },
          triggerColor: timeShell.triggerColor === timeShell.fieldColor ? null : { expected: timeShell.fieldColor, actual: timeShell.triggerColor }
        } : (['weight','hours'].includes(pageName) ? { missing: 'approved time shell is required on this page' } : null);
        if (timeShellDifferences && Object.values(timeShellDifferences).some(Boolean)) appearanceDifferences.timeShell = timeShellDifferences;
        const beforePath = resolve(output, key + '-cf01799.png');
        const afterPath = resolve(output, key + '-current.png');
        await before.screenshot({ path: beforePath, fullPage: false, animations: 'disabled' });
        await after.screenshot({ path: afterPath, fullPage: false, animations: 'disabled' });

        const beforeMasks = await before.locator('#page-' + pageName + ' input.date-display').evaluateAll(nodes =>
          nodes.map(node => {
            const rect = node.getBoundingClientRect();
            return { x: rect.x + 7, y: rect.y + 4, right: rect.right - 7, bottom: rect.bottom - 4 };
          })
        );
        const afterMasks = await after.locator('#page-' + pageName + ' input.date-display').evaluateAll(nodes =>
          nodes.map(node => {
            const rect = node.getBoundingClientRect();
            return { x: rect.x + 7, y: rect.y + 4, right: rect.right - 7, bottom: rect.bottom - 4 };
          })
        );
        /* Approved time-shell fix intentionally differs from cf01799; only its field content is pixel-exempt, while shell geometry and tokens are asserted above. */
        const beforeTimeMasks = await before.locator('#page-' + pageName + ' .mc-modern-time, #page-' + pageName + ' .arya-modern-time').evaluateAll(nodes =>
          nodes.map(node => {
            const rect = node.getBoundingClientRect();
            const fieldRect = (node.closest('.field') || node.parentElement).getBoundingClientRect();
            return { x: fieldRect.x - 3, y: rect.y - 3, right: fieldRect.right + 3, bottom: fieldRect.bottom + 3 };
          })
        );
        const afterTimeMasks = await after.locator('#page-' + pageName + ' .mc-modern-time, #page-' + pageName + ' .arya-modern-time').evaluateAll(nodes =>
          nodes.map(node => {
            const rect = node.getBoundingClientRect();
            const fieldRect = (node.closest('.field') || node.parentElement).getBoundingClientRect();
            return { x: fieldRect.x - 3, y: rect.y - 3, right: fieldRect.right + 3, bottom: fieldRect.bottom + 3 };
          })
        );
        const dateMasks = [...beforeMasks, ...afterMasks];
        const timeMasks = [...beforeTimeMasks, ...afterTimeMasks];
        const a = PNG.sync.read(readFileSync(beforePath));
        const b = PNG.sync.read(readFileSync(afterPath));
        assert.equal(a.width, b.width, key + ' screenshot widths must match.');
        assert.equal(a.height, b.height, key + ' screenshot heights must match.');
        const diff = new PNG({ width: a.width, height: a.height });
        let outsideChanged = 0, dateChanged = 0, timeChanged = 0;
        let minX = a.width, minY = a.height, maxX = -1, maxY = -1;
        const inside = (rects, x, y) => rects.some(rect => x >= rect.x && x <= rect.right && y >= rect.y && y <= rect.bottom);
        for (let y = 0; y < a.height; y++) {
          for (let x = 0; x < a.width; x++) {
            const offset = (y * a.width + x) * 4;
            const different = a.data[offset] !== b.data[offset] ||
              a.data[offset + 1] !== b.data[offset + 1] ||
              a.data[offset + 2] !== b.data[offset + 2] ||
              a.data[offset + 3] !== b.data[offset + 3];
            if (!different) continue;
            if (inside(dateMasks, x, y)) {
              dateChanged++;
              diff.data[offset] = 255; diff.data[offset + 1] = 191;
              diff.data[offset + 2] = 0; diff.data[offset + 3] = 255;
            } else if (inside(timeMasks, x, y)) {
              timeChanged++;
              diff.data[offset] = 0; diff.data[offset + 1] = 128;
              diff.data[offset + 2] = 255; diff.data[offset + 3] = 255;
            } else {
              outsideChanged++;
              minX = Math.min(minX, x); minY = Math.min(minY, y);
              maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
              diff.data[offset] = 255; diff.data[offset + 1] = 0;
              diff.data[offset + 2] = 0; diff.data[offset + 3] = 255;
            }
          }
        }
        const diffPath = resolve(output, key + '-diff.png');
        writeFileSync(diffPath, PNG.sync.write(diff));
        const result = { page: pageName, width, theme: mode, baselineAppearance: beforeAppearance,
          currentAppearance: afterAppearance, appearanceDifferences,
          changedPixelsInsideDateFields: dateChanged, changedPixelsInsideTimeFields: timeChanged,
          changedPixelsOutsideDateAndTimeFields: outsideChanged,
          diffBoundsOutsideAllowedFields: outsideChanged ? { left: minX, top: minY, right: maxX, bottom: maxY } : null,
          allowedDateRegions: dateMasks.length, allowedTimeRegions: timeMasks.length };
        results.push(result);
        if (outsideChanged || Object.keys(appearanceDifferences).length) failures.push(result);
      }
    }
  }

  writeFileSync(resolve(output, 'summary.json'), JSON.stringify({ baseline: baselineSha, current: process.env.GITHUB_SHA || 'working-tree', results, failures, pageErrors }, null, 2));
  if (pageErrors.before.length || pageErrors.after.length) {
    throw new Error('Visual comparison pages emitted JavaScript errors: ' + JSON.stringify(pageErrors));
  }
  if (failures.length) {
    throw new Error('Unexpected pixel differences outside date and time fields versus cf01799: ' + JSON.stringify(failures));
  }
  console.log('PASS cf01799 visual baseline: 20 screenshots, 5 pages, 390/1280, light/dark; date/time differences reported separately, with no other pixel differences.');
  await beforeContext.close();
  await afterContext.close();
} finally {
  await browser.close();
}
