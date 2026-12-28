/* وضعیت: آزمون یکپارچگی کتابخانه مستقل کنترل‌ها در رابط آریا؛ همه کنترل‌های سفارشی و API سازگاری را بررسی می‌کند. تغییر بعدی نیازمند تأیید مالک است. */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../src/IRP.Api/wwwroot/', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const bundle = read('lib/modern-controls/modern-controls.js');
const libraryCss = read('lib/modern-controls/modern-controls.css');
const textCss = read('controls/controls.css');
const themeCss = read('css/arya-modern-controls-theme.css');
const compat = read('js/arya-modern-controls-compat.js');
const textModule = read('controls/textbox.js');
const browser = await chromium.launch({ headless: true });
const errors = [];
try {
 const page = await browser.newPage();
 page.on('pageerror', error => errors.push(error.message));
 await page.setContent(`<!doctype html><html lang="fa" dir="rtl"><head></head><body><form>
 <select id="combo" data-mc-list="demo"><option value="">انتخاب</option><option value="1">دستگاه ۱۲</option></select>
 <select id="listbox" multiple><option value="a">فروردین</option><option value="b">اردیبهشت</option></select>
 <input id="date" class="date-display" type="text" inputmode="none">
 <input id="time" type="time" step="1"><button id="button" type="button" data-mc-register>آزمایش</button>
 <label><input id="checkbox" type="checkbox">گزینه</label><label><input id="radio" type="radio" name="r">رادیو</label>
 <input id="file" type="file"><input id="text" type="text" value="۱۲۳">
 </form></body></html>`);
 await page.addStyleTag({content:textCss+'\n'+libraryCss+'\n'+themeCss});
 await page.addScriptTag({content:bundle});
 await page.addScriptTag({content:compat});
 await page.addScriptTag({content:textModule});
 await page.waitForFunction(()=>window.ModernControls?.modules?.().length===8);
 const state=await page.evaluate(()=>({
  modules:window.ModernControls.modules(),
  controls:['combo','listbox','date','time','button','checkbox','radio','file'].map(id=>[id,document.getElementById(id).getAttribute('data-mc-modern')]),
  textBox:document.getElementById('text').getAttribute('data-arya-modern'),
  timeNotTextBox:!document.getElementById('time').hasAttribute('data-arya-modern'),
  compatibility:window.AryaModernControls===window.ModernControls,
  core:typeof window.AryaControlsCore?.normalizeDigits==='function'
 }));
 assert.deepEqual(state.modules,['combo','listbox','date','time','button','checkbox','radio','file']);
 assert.deepEqual(state.controls,[['combo','combo'],['listbox','listbox'],['date','date'],['time','time'],['button','button'],['checkbox','checkbox'],['radio','radio'],['file','file']]);
 assert.equal(state.textBox,'text');assert.equal(state.timeNotTextBox,true);assert.equal(state.compatibility,true);assert.equal(state.core,true);
 assert.deepEqual(errors,[]);
 console.log('PASS Arya uses all eight controls from standalone ModernControls.Web; TextBox extension remains compatible.');
} finally { await browser.close(); }
