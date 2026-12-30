// وضعیت: ثبت تصویر صفحات تشخیصی کنترل‌ها در اندازه موبایل و دسکتاپ؛ تغییر بعدی نیازمند تأیید مالک پروژه است.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({ headless: true });
const run = process.env.GITHUB_RUN_NUMBER || 'local';
const pages = [
  'all-controls-digit-mode-diagnostic.html',
  'controls-diagnostic.html',
  'datepicker-mobile-diagnostic.html',
  'timepicker-diagnostic.html'
];

try {
  mkdirSync('artifacts', { recursive: true });
  for (const width of [390, 1280]) {
    for (const file of pages) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(pathToFileURL(resolve('IRP-V1/controls/portable', file)).href, { waitUntil: 'load' });
      await page.waitForTimeout(300);
      await page.screenshot({
        path: `artifacts/diagnostic-${run}-${file.replace('.html', '')}-${width}.png`,
        fullPage: true
      });
      assert.deepEqual(errors, [], `Browser errors in ${file}: ${errors.join('; ')}`);
      await page.close();
    }
  }
  console.log('PASS diagnostic screenshots: controls, mobile DatePicker and TimePicker at 390px and 1280px.');
} finally {
  await browser.close();
}
