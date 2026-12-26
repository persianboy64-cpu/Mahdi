// وضعیت: آزمون مرورگری صفحه controls-gallery.html؛ پوشش همه کنترل‌ها، پوسته‌ها، Popupهای بدنه و توکن‌های میزبان.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(pathToFileURL(resolve('IRP-V1/e2e/controls-gallery.html')).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.AryaControls?.text&&window.AryaModernControls?.modules().length===8);
  assert.deepEqual(await page.evaluate(()=>window.AryaModernControls.modules()),['combo','listbox','date','time','button','checkbox','radio','file']);
  assert.equal(await page.locator('#integerText').inputValue(),'۱۲۳۴۵');
  assert.equal(await page.locator('#integerText').getAttribute('data-arya-modern'),'text');
  assert.equal(await page.locator('#notesText').getAttribute('data-arya-modern'),'text');

  const combo=page.locator('#combo');
  const comboHost=combo.locator('xpath=..');
  const comboSearch=comboHost.locator('.arya-combo-input');
  await comboSearch.click();
  const comboPopup=comboHost.locator('.arya-combo-popup');
  await comboPopup.waitFor({state:'visible'});
  await comboPopup.locator('.arya-combo-option').filter({hasText:'بیل مکانیکی ۰۳'}).waitFor();
  assert.equal(await combo.locator('option[value="loader-1"]').count(),1);

  const list=page.locator('#list');
  const listHost=list.locator('xpath=..');
  await listHost.locator('.arya-listbox-option').filter({hasText:'بیل مکانیکی ۰۳'}).waitFor();
  assert.deepEqual(await list.evaluate(el=>[...el.selectedOptions].map(option=>option.value)),['loader-1']);
  await listHost.locator('.arya-listbox-search').fill('کامیون');
  await listHost.locator('.arya-listbox-option').filter({hasText:'کامیون ۰۲'}).waitFor();
  assert.equal(await listHost.locator('.arya-listbox-option').count(),2);
  await listHost.locator('.arya-listbox-search').fill('');
  assert.deepEqual(await list.evaluate(el=>[...el.selectedOptions].map(option=>option.value)),['loader-1']);

  const date=page.locator('#date');
  await page.locator('#openDate').click();
  const calendar=page.locator('.arya-date-popup');
  await calendar.waitFor({state:'visible'});
  assert.ok(await calendar.locator('.arya-date-day').count()>20);
  const initialDateTheme=await page.evaluate(()=>{
    const input=document.querySelector('#date'),popup=document.querySelector('.arya-date-popup'),probe=document.createElement('span');
    probe.style.backgroundColor='var(--arya-control-bg)';input.parentElement.appendChild(probe);
    const expected=getComputedStyle(probe).backgroundColor,actual=getComputedStyle(popup).backgroundColor;probe.remove();return{expected,actual};
  });
  assert.equal(initialDateTheme.actual,initialDateTheme.expected,'Body-appended calendar must follow the host control tokens.');
  await calendar.locator('.arya-date-day:not(.empty):not(:disabled)').first().click();

  const time=page.locator('#time');
  await page.locator('#openTime').click();
  const timePanel=page.locator('.arya-time-panel');
  await timePanel.waitFor({state:'visible'});
  assert.equal(await timePanel.locator('.arya-time-column').count(),3);
  assert.equal(await timePanel.locator('.arya-time-accept').count(),1);

  const legacy=page.locator('.legacy-sample');
  assert.equal(await legacy.getAttribute('data-arya-modern'),'button-preserved');
  assert.equal(await legacy.evaluate(el=>el.classList.contains('arya-modern-button')),false);
  const modernButton=page.locator('#normalButton');
  assert.equal(await modernButton.evaluate(el=>el.classList.contains('arya-modern-button')),true);
  await modernButton.click();
  assert.match(await page.locator('#actionStatus').textContent(),/دکمه استاندارد/);
  await page.locator('#checkOne').check();
  assert.equal(await page.locator('#checkOne').getAttribute('aria-checked'),'true');
  await page.locator('input[name="sampleRadio"][value="b"]').check();
  assert.equal(await page.locator('input[name="sampleRadio"][value="b"]').getAttribute('aria-checked'),'true');
  await page.locator('#file').setInputFiles({name:'arya-gallery.txt',mimeType:'text/plain',buffer:Buffer.from('arya')});
  assert.equal(await page.locator('.arya-file-name').textContent(),'arya-gallery.txt');

  await page.locator('#openDialog').click();
  const dialog=page.locator('#sampleDialog');
  await dialog.waitFor({state:'visible'});
  const dialogColors=await page.evaluate(()=>{
    const dialog=document.querySelector('#sampleDialog'),probe=document.createElement('span');
    probe.style.backgroundColor='var(--arya-control-bg)';document.body.appendChild(probe);
    const expected=getComputedStyle(probe).backgroundColor,actual=getComputedStyle(dialog).backgroundColor;probe.remove();return{expected,actual};
  });
  assert.equal(dialogColors.actual,dialogColors.expected,'Custom dialog background must follow current theme tokens.');
  await page.locator('#dialogCancel').click();
  await page.locator('.action-menu summary').click();
  await page.locator('[data-menu-action="edit"]').waitFor({state:'visible'});
  await page.locator('[data-menu-action="edit"]').click();
  assert.match(await page.locator('#actionStatus').textContent(),/ویرایش/);

  const themeButton=page.locator('#normalButton');
  await themeButton.evaluate(el=>el.style.transition='none');
  for(const mode of ['light','dark','contrast','system']){
    await page.locator('[data-theme-choice="'+mode+'"]').click();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const result=await page.evaluate(()=>{
      const button=document.querySelector('#normalButton'),style=getComputedStyle(button),probe=document.createElement('span');
      probe.style.backgroundColor='var(--arya-control-bg)';probe.style.color='var(--arya-control-ink)';probe.style.borderColor='var(--arya-control-border)';document.body.appendChild(probe);
      const token=getComputedStyle(probe);const value={bg:style.backgroundColor,ink:style.color,border:style.borderColor,tokenBg:token.backgroundColor,tokenInk:token.color,tokenBorder:token.borderColor};probe.remove();return value;
    });
    assert.equal(result.bg,result.tokenBg,mode+' theme button background must follow tokens');
    assert.equal(result.ink,result.tokenInk,mode+' theme button text must follow tokens');
    assert.equal(result.border,result.tokenBorder,mode+' theme button border must follow tokens');
  }

  await page.locator('[data-theme-choice="dark"]').click();
  await page.locator('#hostTokens').click();
  await page.locator('#openDate').click();
  await calendar.waitFor({state:'visible'});
  const hostTheme=await page.evaluate(()=>{
    const input=document.querySelector('#date'),popup=document.querySelector('.arya-date-popup');
    return{expected:getComputedStyle(input).getPropertyValue('--arya-control-bg').trim(),actual:getComputedStyle(popup).backgroundColor,inkExpected:getComputedStyle(input).getPropertyValue('--arya-control-ink').trim(),inkActual:getComputedStyle(popup).color};
  });
  assert.equal(hostTheme.expected,'#fdf4ff');
  assert.equal(hostTheme.actual,'rgb(253, 244, 255)','Body-appended calendar must inherit ancestor-only host background tokens.');
  assert.equal(hostTheme.inkActual,'rgb(88, 28, 135)','Body-appended calendar must inherit ancestor-only host text tokens.');
  await calendar.locator('.arya-date-day:not(.empty):not(:disabled)').first().click();

  await comboSearch.press('Escape');
  if(await timePanel.evaluate(el=>el.hidden))await page.locator('#openTime').click();
  await timePanel.waitFor({state:'visible'});
  await timePanel.locator('.arya-time-accept').click();
  await page.setViewportSize({width:390,height:844});
  await comboSearch.click();
  await page.locator('#openDate').click();
  await page.locator('#openTime').click();
  mkdirSync('artifacts',{recursive:true});
  await page.screenshot({path:'artifacts/controls-gallery-390.png',fullPage:true});
  await page.setViewportSize({width:1280,height:900});
  await page.screenshot({path:'artifacts/controls-gallery-1280.png',fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('PASS controls gallery: TextBox, ComboBox, ListBox, DatePicker, TimePicker, Button, Checkbox, Radio, FilePicker, Dialog, Action Menu, themes and ancestor-only popup tokens.');
}finally{
  await browser.close();
}