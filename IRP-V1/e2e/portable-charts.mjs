// وضعیت: آزمون مستقل موتور نمودار؛ بدون سرویس آریا، API یا کنترل‌های میزبان.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';

const htmlPath=fileURLToPath(new URL('./portable-charts.html',import.meta.url));
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.goto(pathToFileURL(htmlPath).href);
  await page.waitForFunction(()=>window.portableChartResults?.ready===true);
  const result=await page.evaluate(()=>window.portableChartResults);
  assert.equal(result.version,'1.4.1','Standalone chart engine version mismatch');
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
  console.log('PASS portable charts: 10 chart types, hostile host CSS, no app globals, injected storage and full lifecycle.');
}finally{
  await browser.close();
}
