// وضعیت: آزمون مستقل موتور نمودار؛ پوسته‌ها، توکن‌ها، Tooltip، خروجی جاری و گرادیانت زاویه‌ای گیج را بدون API می‌سنجد.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';

const htmlPath=fileURLToPath(new URL('./portable-charts.html',import.meta.url));
const artifactDir='artifacts';mkdirSync(artifactDir,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const pageErrors=[];
  const failedRequests=[];
  page.on('pageerror',error=>pageErrors.push(error.stack||error.message));
  page.on('requestfailed',request=>failedRequests.push(request.url()+': '+(request.failure()?.errorText||'request failed')));
  await page.goto(pathToFileURL(htmlPath).href);
  if(pageErrors.length||failedRequests.length){
    throw new Error('Portable chart page failed before readiness. Page errors: '+pageErrors.join(' | ')+'; failed requests: '+failedRequests.join(' | '));
  }
  try {
    await page.waitForFunction(()=>window.ModernControls?.version==='2.3.11'&&document.querySelector('#theme-button')?.getAttribute('data-mc-modern')==='button',null,{timeout:5000});
  } catch(error) {
    const state=await page.evaluate(()=>({version:window.ModernControls?.version,modules:window.ModernControls?.modules?.(),buttonClass:document.querySelector('#theme-button')?.className,buttonMark:document.querySelector('#theme-button')?.getAttribute('data-mc-modern'),tabIndex:document.querySelector('#theme-button')?.tabIndex,errors:[]}));
    throw new Error('ModernControls did not register the standalone button: '+JSON.stringify(state),{cause:error});
  }
  try {
    await page.waitForFunction(()=>window.portableChartResults?.ready===true);
  } catch(error) {
    const state=await page.evaluate(()=>({
      ready:window.portableChartResults?.ready===true,
      engine:typeof window.AryaChartEngine,
      protocol:location.protocol,
      chartHosts:document.querySelectorAll('#charts .chart-host').length,
      svgCount:document.querySelectorAll('svg').length,
      bodyText:document.body.innerText.slice(0,1200)
    }));
    throw new Error('Portable chart readiness timed out. State: '+JSON.stringify(state)+'; page errors: '+pageErrors.join(' | ')+'; failed requests: '+failedRequests.join(' | '),{cause:error});
  }
  const result=await page.evaluate(()=>window.portableChartResults);
  assert.equal(result.version,'1.4.2','Standalone chart engine version mismatch');
  assert.equal(result.fileProtocol,true,'Portable chart demo must run from local files');
  assert.equal(result.noAppGlobals,true,'Chart engine must not require Arya app globals');
  assert.equal(result.storageAdapter,true,'Chart engine must accept injected storage');
  assert.deepEqual(result.types,['bar','stacked','hbar','line','area','scatter','pie','donut','radar','gauge']);
  assert.ok(result.rendered.every(chart=>chart.svg&&chart.settingsButton&&chart.width>0&&!chart.invalid),
    'Every chart type must render under hostile host CSS: '+JSON.stringify(result.rendered));
  assert.equal(result.beforeTitle,'چرخه مستقل');
  assert.equal(result.afterTitle,'چرخه به‌روزشده');
  assert.deepEqual(result.afterLabels,['الف','ب','ج']);
  assert.equal(result.afterViewBox,'360x240');
  assert.equal(result.settingsOpens,true,'Native chart settings must work without ModernControls globals');
  assert.equal(result.destroyed,true);
  assert.equal(result.afterDestroy,null);
  const normalizeColor=value=>{const v=String(value).trim().toLowerCase(),h=/^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);if(h){const x=h[1].length===3?[...h[1]].map(ch=>ch+ch).join(''):h[1];return x.match(/../g).map(part=>parseInt(part,16)).join(',')}const m=/^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(v);return m?[+m[1],+m[2],+m[3]].join(','):v};
  const contrastRatio=(a,b)=>{
    const rgb=value=>{const m=String(value).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);if(m)return [+m[1],+m[2],+m[3]];const h=String(value).replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16));};
    const lum=value=>{const channels=rgb(value).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]};
    const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  };
  for(const mode of ['light','dark','contrast']){
    await page.evaluate(value=>{document.documentElement.dataset.theme=value;},mode);
    await page.mouse.move(0,0);
    await page.waitForFunction(()=>{
      const host=document.querySelector('#theme-chart'),svg=host?.querySelector('svg');
      if(!svg)return false;
      const probe=document.createElement('span');probe.style.backgroundColor='var(--arya-control-bg)';probe.style.color='var(--arya-control-ink)';host.appendChild(probe);
      const expected=getComputedStyle(probe).color,actual=svg.getAttribute('fill');probe.remove();const norm=value=>{const v=String(value).trim().toLowerCase(),h=/^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);if(h){const x=h[1].length===3?[...h[1]].map(ch=>ch+ch).join(''):h[1];return x.match(/../g).map(part=>parseInt(part,16)).join(',')}const m=/^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(v);return m?[+m[1],+m[2],+m[3]].join(','):v};return norm(actual)===norm(expected);
    });
    const colors=await page.evaluate(()=>{
      const host=document.querySelector('#theme-chart'),svg=host.querySelector('svg');
      const probe=document.createElement('span');probe.style.backgroundColor='var(--arya-control-bg)';probe.style.color='var(--arya-control-ink)';host.appendChild(probe);
      const expectedBg=getComputedStyle(probe).backgroundColor,expectedInk=getComputedStyle(probe).color;probe.remove();
      return {bg:expectedBg,ink:expectedInk,hostBg:getComputedStyle(host).backgroundColor,svgBg:svg.querySelector('rect').getAttribute('fill'),svgInk:svg.getAttribute('fill')};
    });
    assert.equal(normalizeColor(colors.svgBg),normalizeColor(colors.bg),mode+' chart background must follow --arya-control-bg');
    assert.equal(normalizeColor(colors.svgInk),normalizeColor(colors.ink),mode+' chart text/axis/legend must follow --arya-control-ink');
    assert.equal(normalizeColor(colors.hostBg),normalizeColor(colors.bg),mode+' chart card must follow --arya-control-bg');
    assert.ok(contrastRatio(colors.bg,colors.ink)>=4.5,mode+' chart text contrast must be at least 4.5:1');
  await page.evaluate(()=>document.activeElement?.blur());
  await page.mouse.move(0,0);
  await page.waitForFunction(()=>{const el=document.querySelector('#theme-button');const probe=document.createElement('span');probe.style.backgroundColor='var(--arya-control-bg)';document.body.appendChild(probe);const expected=getComputedStyle(probe).backgroundColor;probe.remove();return !!el&&getComputedStyle(el).backgroundColor===expected;},null,{timeout:1000});
  const buttonColors=await page.locator('#theme-button').evaluate(el=>{
    const probe=document.createElement('span');probe.style.backgroundColor='var(--arya-control-bg)';probe.style.color='var(--arya-control-ink)';probe.style.borderColor='var(--arya-control-border)';document.body.appendChild(probe);
    const tokens=getComputedStyle(probe),style=getComputedStyle(el);const result={bg:style.backgroundColor,ink:style.color,border:style.borderColor,radius:style.borderRadius,tokenBg:tokens.backgroundColor,tokenInk:tokens.color,tokenBorder:tokens.borderColor};probe.remove();return result;
  });
  assert.equal(buttonColors.bg,buttonColors.tokenBg,mode+' registered button background must use control tokens');
  assert.equal(buttonColors.ink,buttonColors.tokenInk,mode+' registered button text must use control tokens');
  assert.equal(buttonColors.border,buttonColors.tokenBorder,mode+' registered button border must use control tokens');
  assert.equal(buttonColors.radius,'8px','Registered button radius must be 8px');
  assert.equal(await page.locator('#theme-button').getAttribute('data-mc-modern'),'button','Theme button must be registered by ModernControls.');
  assert.equal(await page.locator('#theme-button').evaluate(el=>el.classList.contains('mc-modern-button')),true,'Registered button must receive the shared button class.');
    await page.locator('#theme-button').hover();
    // Wait for the 150ms custom-button hover transition before reading computed styles.
    await page.waitForFunction(()=>{const el=document.querySelector('#theme-button');const probe=document.createElement('span');probe.style.backgroundColor='var(--arya-control-soft)';document.body.appendChild(probe);const expected=getComputedStyle(probe).backgroundColor;probe.remove();return !!el&&getComputedStyle(el).backgroundColor===expected;},null,{timeout:1000});
  const buttonHover=await page.locator('#theme-button').evaluate(el=>{const probe=document.createElement('span');probe.style.backgroundColor='var(--arya-control-soft)';document.body.appendChild(probe);const expected=getComputedStyle(probe).backgroundColor,actual=getComputedStyle(el).backgroundColor;probe.remove();return {expected,actual}});
  assert.equal(buttonHover.actual,buttonHover.expected,mode+' button hover must follow --arya-control-soft');
  await page.locator('#keyboard-start').focus();
  await page.keyboard.press('Tab');
  const focusVisible=await page.locator('#theme-button').evaluate(el=>({focused:document.activeElement===el,shadow:getComputedStyle(el).boxShadow}));
  assert.equal(focusVisible.focused,true,'Registered button must remain keyboard focusable');
  assert.notEqual(focusVisible.shadow,'none','Registered button must show a focus-visible indicator');
  const disabled=await page.locator('#theme-button').evaluate(el=>{el.disabled=true;const style=getComputedStyle(el);const value={opacity:style.opacity,cursor:style.cursor};el.disabled=false;el.blur();return value});
  assert.equal(disabled.opacity,'0.5');assert.equal(disabled.cursor,'not-allowed');
  await page.locator('#theme-chart .arya-chart-point').first().hover();
    const tooltip=await page.locator('#aryaChartTooltip').evaluate(el=>({bg:getComputedStyle(el).backgroundColor,ink:getComputedStyle(el).color,display:getComputedStyle(el).display}));
    assert.equal(tooltip.bg,colors.bg,mode+' tooltip background must follow chart tokens');
    assert.equal(tooltip.ink,colors.ink,mode+' tooltip text must follow chart tokens');
    assert.equal(tooltip.display,'block',mode+' tooltip must show for a hovered chart point');
    await page.locator('#theme-chart .arya-chart-settings-trigger').click();
    const dialog=await page.locator('#aryaChartSettingsDialog').evaluate(el=>({bg:getComputedStyle(el).backgroundColor,ink:getComputedStyle(el).color,open:el.open}));
    assert.equal(dialog.bg,colors.bg,mode+' settings dialog background must follow chart tokens');
    assert.equal(dialog.ink,colors.ink,mode+' settings dialog text must follow chart tokens');
    assert.equal(dialog.open,true,mode+' settings dialog must open');
    await page.locator('#aryaChartSettingsDialog [data-chart-close]').click();
    await page.locator('#theme-chart .arya-chart-point').first().evaluate(el=>el.dispatchEvent(new PointerEvent('pointerleave',{bubbles:true})));
    await page.waitForTimeout(20);
    if(mode==='light'||mode==='dark'){
      for(const width of [390,1280]){
        await page.setViewportSize({width,height:900});
        await page.screenshot({path:artifactDir+'/chart-theme-'+width+'-'+mode+'.png',fullPage:true,animations:'disabled'});
      }
    }
  }
  const gauge=await page.locator('#gauge-chart [data-gauge-gradient-segment]').evaluateAll(nodes=>nodes.map(node=>({t:Number(node.getAttribute('data-gauge-position')),color:node.getAttribute('stroke')})));
  assert.equal(gauge.length,120,'Gauge must use one dense continuous gradient across the full arc');
  const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  const rgbDistance=(a,b)=>Math.sqrt(rgb(a).reduce((sum,v,i)=>sum+(v-rgb(b)[i])**2,0));
  const hue=color=>{const [r,g,b]=rgb(color).map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;if(!delta)return 0;let h=max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;return (h*60+360)%360};
  for(let i=1;i<gauge.length;i++)assert.ok(rgbDistance(gauge[i-1].color,gauge[i].color)<=8,'Gauge gradient has a visible color step at segment '+i);
  const sampleAt=t=>gauge.reduce((best,item)=>Math.abs(item.t-t)<Math.abs(best.t-t)?item:best,gauge[0]);
  const hues=[.03,.25,.5,.75,.97].map(t=>hue(sampleAt(t).color));
  for(let i=1;i<hues.length;i++)assert.ok(hues[i]<=hues[i-1]+1,'Gauge gradient hue must move continuously from green through amber to red: '+hues.join(','));
  assert.ok(hues[0]>95&&hues[2]>25&&hues[2]<75&&hues[4]<15,'Gauge gradient must visibly sample green, amber and red');
  const gaugeGeometry=await page.locator('#gauge-chart > svg:not([aria-hidden="true"])').evaluate(svg=>({ticks:svg.querySelectorAll('path:not([data-gauge-gradient-segment])').length,needle:!!svg.querySelector('.arya-chart-tooltip-target'),labels:[...svg.querySelectorAll('text')].map(x=>x.textContent).filter(x=>x==='E'||x==='F')}));
  assert.ok(gaugeGeometry.ticks>=10&&gaugeGeometry.needle&&gaugeGeometry.labels.includes('E')&&gaugeGeometry.labels.includes('F'),'Gauge needle, ticks and E/F labels must remain present');
  await page.locator('#theme-button').evaluate(el=>el.blur());
  await page.mouse.move(0,0);
  await page.evaluate(()=>{document.documentElement.removeAttribute('data-theme');document.documentElement.dataset.skin='ocean'});
  await page.emulateMedia({colorScheme:'dark'});await page.waitForTimeout(100);
  const osDark=await page.evaluate(()=>{
    const host=document.querySelector('#theme-chart'),svg=host.querySelector('svg'),probe=document.createElement('span');
    probe.style.backgroundColor='var(--arya-control-bg)';probe.style.color='var(--arya-control-ink)';host.appendChild(probe);
    const bg=getComputedStyle(probe).backgroundColor,ink=getComputedStyle(probe).color;probe.remove();
    return {bg,ink,svgBg:svg.querySelector('rect').getAttribute('fill'),svgInk:svg.getAttribute('fill')};
  });
  assert.equal(normalizeColor(osDark.svgBg),normalizeColor(osDark.bg),'System dark mode without data-theme must re-render chart background');
  assert.equal(normalizeColor(osDark.svgInk),normalizeColor(osDark.ink),'System dark mode without data-theme must re-render chart text');
  await page.waitForFunction(()=>{
    const el=document.querySelector('#theme-button');
    const probe=document.createElement('span');
    probe.style.backgroundColor='var(--arya-control-bg)';
    probe.style.color='var(--arya-control-ink)';
    document.body.appendChild(probe);
    const tokens=getComputedStyle(probe),style=el?getComputedStyle(el):null;
    const ready=!!style&&style.backgroundColor===tokens.backgroundColor&&style.color===tokens.color;
    probe.remove();
    return ready;
  },null,{timeout:1000});
  const osDarkButton=await page.locator('#theme-button').evaluate(el=>{const probe=document.createElement('span');probe.style.backgroundColor='var(--arya-control-bg)';probe.style.color='var(--arya-control-ink)';document.body.appendChild(probe);const tokens=getComputedStyle(probe),style=getComputedStyle(el);const result={bg:style.backgroundColor,ink:style.color,expectedBg:tokens.backgroundColor,expectedInk:tokens.color,hasTheme:document.documentElement.hasAttribute('data-theme')};probe.remove();return result});
  assert.equal(osDarkButton.hasTheme,false,'System color-scheme test must run without data-theme');
  assert.equal(osDarkButton.bg,osDarkButton.expectedBg,'Button must follow prefers-color-scheme without data-theme');
  assert.equal(osDarkButton.ink,osDarkButton.expectedInk,'Button text must follow prefers-color-scheme without data-theme');
  const previousSvg=await page.locator('#theme-chart > svg:not([aria-hidden="true"])').elementHandle();
  await page.evaluate(()=>document.documentElement.dataset.skin='rose');
  await page.waitForFunction(svg=>!svg.isConnected,previousSvg);await previousSvg.dispose();
  await page.emulateMedia({colorScheme:'light'});await page.waitForTimeout(80);
  await page.evaluate(()=>document.documentElement.dataset.theme='dark');await page.waitForTimeout(80);
  const themeExport=await page.locator('#theme-chart > svg:not([aria-hidden="true"])').evaluate(svg=>({serialized:new XMLSerializer().serializeToString(svg),bg:svg.querySelector('rect').getAttribute('fill'),ink:svg.getAttribute('fill')}));
  const themeExportTokens=await page.evaluate(()=>{
    const host=document.querySelector('#theme-chart'),probe=document.createElement('span');probe.style.backgroundColor='var(--arya-control-bg)';probe.style.color='var(--arya-control-ink)';host.appendChild(probe);
    const values={bg:getComputedStyle(probe).backgroundColor,ink:getComputedStyle(probe).color};probe.remove();return values;
  });
  assert.equal(normalizeColor(themeExport.bg),normalizeColor(themeExportTokens.bg),'SVG export must preserve the active theme background.');
  assert.equal(normalizeColor(themeExport.ink),normalizeColor(themeExportTokens.ink),'SVG export must preserve the active theme text color.');
  assert.ok(themeExport.serialized.includes(themeExport.bg)&&themeExport.serialized.includes(themeExport.ink),'SVG serialization must retain the rendered theme colors.');
  const customColors={bg:'#123456',fg:'#ffffff',grid:'#abcdef'};
  await page.evaluate(colors=>window.AryaChartEngine.set(document.querySelector('#theme-chart'),{...colors,customSurface:true}),customColors);
  await page.evaluate(()=>document.documentElement.dataset.theme='light');await page.waitForTimeout(80);
  const preserved=await page.locator('#theme-chart > svg:not([aria-hidden="true"])').evaluate(svg=>({bg:svg.querySelector('rect').getAttribute('fill'),ink:svg.getAttribute('fill')}));
  assert.equal(preserved.bg,customColors.bg,'Saved user custom chart background must win over theme changes');
  assert.equal(preserved.ink,customColors.fg,'Saved user custom chart text must win over theme changes');
  const exportColors=await page.locator('#theme-chart > svg:not([aria-hidden="true"])').evaluate(svg=>new XMLSerializer().serializeToString(svg));
  assert.ok(exportColors.includes(customColors.bg)&&exportColors.includes(customColors.fg),'SVG export must preserve the currently rendered chart colors');
  await page.evaluate(()=>window.AryaChartEngine.set(document.querySelector('#theme-chart'),{customSurface:false}));
  await page.waitForTimeout(50);
  console.log('PASS portable charts: token-driven themes, contrast, live OS/theme/skin updates, tooltip/settings surfaces, custom colors, current-theme SVG export, continuous angle-mapped gauge gradient and responsive screenshots.');

}finally{
  await browser.close();
}
