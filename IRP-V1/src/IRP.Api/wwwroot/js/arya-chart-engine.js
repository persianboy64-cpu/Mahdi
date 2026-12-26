/* وضعیت: موتور مشترک نمودارهای آریا؛ سطوح، محورها، راهنما، Tooltip و تنظیمات از --arya-control-* پیروی می‌کنند؛ گیج یک گرادیانت پیوسته زاویه‌محور دارد. تغییر بعدی نیازمند تأیید مالک پروژه است. */
(()=>{"use strict";
const defaults={type:'bar',title:'گزارش کارکرد',xTitle:'',yTitle:'',width:640,height:400,font:13,c0:'#2563eb',c1:'#f59e0b',c2:'#10b981',c3:'#ef4444',c4:'#8b5cf6',c5:'#06b6d4',bg:'#ffffff',fg:'#344054',grid:'#e4e7ec',legend:'bottom',showGrid:true,values:false,persian:true,rtl:true,smooth:false,radius:4,gap:25,line:3,dot:4,fill:25,hole:55,low:25,mid:50,min:'',max:'',customPalette:false,customSurface:false,themeAware:false,gradient:true};
let chartGradientSequence=0;
function gradientTint(hex,amount=.38){const m=/^#([0-9a-f]{6})$/i.exec(String(hex||''));if(!m)return String(hex||'#2563eb');const n=parseInt(m[1],16),r=n>>16,g=n>>8&255,b=n&255;return '#'+[r,g,b].map(v=>Math.round(v+(255-v)*amount).toString(16).padStart(2,'0')).join('')}
const chartThemeTokenNames=["--arya-control-bg","--arya-control-ink","--arya-control-border","--arya-control-soft","--arya-control-muted","--arya-control-accent","--arya-control-on-accent","--arya-control-error","--arya-control-success"];
let chartTooltipNode=null;
function syncChartControlTheme(source,target){
 if(!source||!target||typeof getComputedStyle!=="function")return target;
 const computed=getComputedStyle(source);
 chartThemeTokenNames.forEach(name=>{const value=computed.getPropertyValue(name).trim();if(value)target.style.setProperty(name,value)});
 target.dataset.aryaControlThemeSurface="true";return target;
}
function ensureChartTooltip(source){
 if(typeof document==="undefined")return null;
 if(!chartTooltipNode||!chartTooltipNode.isConnected){
  chartTooltipNode=document.createElement("div");chartTooltipNode.className="arya-chart-tooltip";chartTooltipNode.id="aryaChartTooltip";chartTooltipNode.setAttribute("role","tooltip");chartTooltipNode.setAttribute("aria-hidden","true");document.body.appendChild(chartTooltipNode);
 }
 syncChartControlTheme(source,chartTooltipNode);return chartTooltipNode;
}
function bindChartTooltips(svg,source){
 if(!svg||typeof document==="undefined")return;
 const tooltip=ensureChartTooltip(source);if(!tooltip)return;
 const hide=()=>{tooltip.style.display="none";tooltip.setAttribute("aria-hidden","true")};
 const show=(label,x,y)=>{
  if(!label)return;syncChartControlTheme(source,tooltip);tooltip.textContent=label;tooltip.style.display="block";tooltip.setAttribute("aria-hidden","false");
  const width=tooltip.offsetWidth,height=tooltip.offsetHeight,pad=8;
  tooltip.style.left=Math.max(pad,Math.min(window.innerWidth-width-pad,x+12))+"px";
  tooltip.style.top=Math.max(pad,Math.min(window.innerHeight-height-pad,y+12))+"px";
 };
 svg.querySelectorAll(".arya-chart-point,.arya-chart-tooltip-target").forEach(point=>{
  const title=point.querySelector("title"),label=(title?.textContent||"").trim();if(!label)return;
  title.remove();point.setAttribute("aria-label",label);point.setAttribute("tabindex","0");
  point.addEventListener("pointerenter",event=>show(label,event.clientX,event.clientY));
  point.addEventListener("pointermove",event=>show(label,event.clientX,event.clientY));
  point.addEventListener("pointerleave",hide);
  point.addEventListener("focus",()=>{const rect=point.getBoundingClientRect();show(label,rect.left+rect.width/2,rect.top+rect.height/2)});
  point.addEventListener("blur",hide);
 });
}
function interpolateGaugeColor(a,b,t){
 const parse=value=>[1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
 const x=parse(a),y=parse(b),rgb=x.map((v,i)=>Math.round(v+(y[i]-v)*Math.max(0,Math.min(1,t))));
 return "#"+rgb.map(v=>v.toString(16).padStart(2,"0")).join("");
}
function gaugeGradientColor(t){
 const green="#16a34a",amber="#eab308",red="#dc2626";
 return t<=.5?interpolateGaugeColor(green,amber,t*2):interpolateGaugeColor(amber,red,(t-.5)*2);
}
const latin=s=>String(s??'').replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const chartTypesAllowed=['bar','stacked','hbar','line','area','scatter','pie','donut','radar','gauge'];
const chartColorKeys=['c0','c1','c2','c3','c4','c5','bg','fg','grid'];
const chartBooleanKeys=['showGrid','values','persian','rtl','smooth','customPalette','customSurface','themeAware','gradient'];
const chartNumberRanges={width:[240,2400],height:[200,1600],font:[8,30],radius:[0,30],gap:[0,90],line:[1,12],dot:[0,16],fill:[0,100],hole:[0,90],low:[0,100],mid:[0,100]};
function normalizeChartOptions(source={}){
 const o={...defaults,...(source&&typeof source==='object'?source:{})};
 if(!chartTypesAllowed.includes(o.type))o.type=defaults.type;
 if(!['bottom','top','none'].includes(o.legend))o.legend=defaults.legend;
 chartColorKeys.forEach(key=>{if(typeof o[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(o[key]))o[key]=defaults[key]});
 chartBooleanKeys.forEach(key=>{if(typeof o[key]!=='boolean')o[key]=defaults[key]});
 Object.entries(chartNumberRanges).forEach(([key,[min,max]])=>{const value=Number(o[key]);o[key]=Number.isFinite(value)?Math.max(min,Math.min(max,value)):defaults[key]});
 ['title','xTitle','yTitle'].forEach(key=>{o[key]=typeof o[key]==='string'?o[key].slice(0,160):defaults[key]});
 ['min','max'].forEach(key=>{if(o[key]==='')return;const value=Number(latin(String(o[key])));o[key]=Number.isFinite(value)?String(value):defaults[key]});
 if(typeof o.onSelect!=='function')delete o.onSelect;
 return o;
}
const chartNumber=value=>{const number=Number(latin(String(value??'')));return Number.isFinite(number)?number:0};
function parseChartData(input){
 if(input&&typeof input==='object'&&Array.isArray(input.labels)&&Array.isArray(input.series)){
  const labels=input.labels.slice(0,100).map(x=>String(x??''));
  const rawSeries=input.series.slice(0,6);
  const series=rawSeries.map(row=>(Array.isArray(row)?row.slice(0,labels.length):[]).map(chartNumber));
  const names=Array.isArray(input.names)?input.names.slice(0,6).map(x=>String(x??'')):series.map((_,i)=>'سری '+(i+1));
  const displaySeries=Array.isArray(input.displaySeries)?input.displaySeries.slice(0,6).map(row=>(Array.isArray(row)?row.slice(0,labels.length):[]).map(chartNumber)):series.map(row=>row.slice());
  return {names,labels,series,displaySeries};
 }
 const rows=String(input??'').trim().split('\n').filter(Boolean).map(r=>r.split(/[\t,،]/).map(c=>c.trim()));
 if(rows.length<2)return {names:[],labels:[],series:[]};
 const names=rows[0].slice(1,7),body=rows.slice(1,101);
 const series=names.map((_,s)=>body.map(r=>chartNumber(r[s+1]||'')));
 return {names,labels:body.map(r=>r[0]||''),series,displaySeries:series.map(row=>row.slice())};
}
function renderChart(target,options={},inputData=''){
 const o=normalizeChartOptions(options);
 const gradientPrefix='arya-chart-gradient-'+(++chartGradientSequence)+'-';
 if(typeof document!=='undefined'){
  const css=getComputedStyle(target),read=(name,fallback)=>css.getPropertyValue(name).trim()||fallback;
  if(o.themeAware){
   const palette=[read('--blue','#4778f5'),read('--cyan','#2bb6bd'),read('--green','#149b72'),read('--amber','#c58a27'),read('--red','#d85c65'),read('--muted','#758198')];
   if(!o.customPalette)palette.forEach((value,i)=>o['c'+i]=value);
  }
  if(!o.customSurface){o.bg=read('--arya-control-bg','#ffffff');o.fg=read('--arya-control-ink','#17243a');o.grid=read('--arya-control-border','#e8edf4');}
 }
 const {names,labels,series,displaySeries}=parseChartData(inputData);
 const num=v=>(+v.toFixed(2)).toLocaleString(o.persian?'fa-IR':'en-US');
 const color=i=>o['c'+i%6];
 const paint=i=>o.gradient?`url(#${gradientPrefix+(i%6)})`:color(i);
 const gradientDefs=o.gradient?Array.from({length:6},(_,i)=>`<linearGradient id="${gradientPrefix+i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${gradientTint(color(i),.48)}"/><stop offset="100%" stop-color="${color(i)}"/></linearGradient>`).join(''):'';
 const text=(x,y,s,anchor='middle',extra='')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" ${extra}>${esc(s)}</text>`;

  const W=Math.max(240,o.width),H=Math.max(200,o.height),f=o.font;
  const round=o.type=='pie'||o.type=='donut';
  let s='';
  if(!names.length||!labels.length){target.textContent='داده‌ای برای نمایش نیست';return null}
  const legendItems=round?labels:names;
  const top=(o.title?f*3:f)+(o.legend=='top'?f*2:0);
  const bottom=H-(o.legend=='bottom'?f*2.2:f*.5);
  if(o.title)s+=text(W/2,f*1.8,o.title,'middle',`font-size="${f*1.4}" font-weight="bold"`);
  if(o.legend!='none'&&o.type!='gauge'){
    const step=Math.min(120,(W-20)/legendItems.length),y=o.legend=='top'?top-f:H-f*.8;
    legendItems.forEach((n,i)=>{const x=W/2+((o.rtl?-1:1)*(i-(legendItems.length-1)/2))*step;
      s+=`<rect x="${x+step/2-14}" y="${y-9}" width="10" height="10" rx="3" fill="${paint(i)}"/>`+text(x-7,y,n)});
  }

  if(o.type=='gauge'){
    // هر دسته یک گیج (حداکثر ۶)، مقدار از سری اول
    const vals=(series[0]||[]).slice(0,6),cols=Math.min(vals.length,vals.length>4||vals.length===3?3:vals.length===1?1:2);
    const lo=o.min!==''?+latin(o.min):0;
    let hi=o.max!==''?+latin(o.max):Math.max(1,...vals);if(!(hi>lo))hi=lo+1;
    const rows=Math.max(1,Math.ceil(vals.length/Math.max(1,cols))),cw=W/Math.max(1,cols),ch=(H-top)/rows;
    // گیج ۲۴۰ درجه است؛ مرکز باید بالاتر از نیمه‌ی ارتفاع قرار گیرد تا قوس و برچسب‌ها داخل SVG بمانند.
    const R=Math.max(18,Math.min(cw*.4,ch*.42));
    vals.forEach((raw,i)=>{
      const v=Number.isFinite(Number(raw))?Number(raw):0;
      const cx=cw*(i%cols+.5),cy=top+ch*Math.floor(i/cols)+R+Math.min(10,ch*.05);
      const k=Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
      const pt=(t,r)=>{const a=(t*240-120)*Math.PI/180;return[cx+r*Math.sin(a),cy-r*Math.cos(a)]};
      const strokeWidth=Math.max(3,R*.13),segments=120;
      // گرادیانت یکنواخت روی پارامتر زاویه‌ای قوس؛ هم‌پوشانی بسیار کم و cap گرد، درزهای مرئی را حذف می‌کند.
      for(let segment=0;segment<segments;segment++){
       const start=segment/segments,end=Math.min(1,(segment+1.12)/segments),sample=(segment+.5)/segments;
       const color=gaugeGradientColor(sample);
       s+=`<path data-gauge-gradient-segment="${segment}" data-gauge-position="${sample.toFixed(4)}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" d="M${pt(start,R)}A${R},${R} 0 ${(end-start)*240>180?1:0} 1 ${pt(end,R)}"/>`;
      }
      for(let t=0;t<=8;t++)s+=`<path stroke="${o.fg}" stroke-width="${t%4?1:2.5}" d="M${pt(t/8,R*.86)}L${pt(t/8,R*(t%4?.77:.72))}"/>`;
      const [ex,ey]=pt(0,R*.55),[fx,fy]=pt(1,R*.55);
      s+=text(ex,ey,'E','middle','font-weight="bold"')+text(fx,fy,'F','middle','font-weight="bold"');
      // آیکون پمپ بنزین در ناحیه‌ی باز گیج
      s+=`<path fill="none" stroke="${o.fg}" stroke-width="1.6" stroke-linejoin="round" d="M${cx-7},${cy-R*.3}v-15h10v15M${cx-9},${cy-R*.3}h14M${cx-5},${cy-R*.3-11}h6M${cx+3},${cy-R*.3-9}h4v7h3v-10l-4,-4"/>`;
      const [nx,ny]=pt(k,R*.78);
      const label=labels[i]||names[0]||'سوخت';
      s+=`<path class="arya-chart-tooltip-target" stroke="${o.fg}" stroke-width="${Math.max(2,o.line)}" stroke-linecap="round" d="M${cx},${cy}L${nx},${ny}"><title>${esc(label)}: ${num(v)}</title></path><circle cx="${cx}" cy="${cy}" r="${R*.09}" fill="${o.fg}"/>`;
      s+=text(cx,cy+R*.68,label);
      if(o.values)s+=text(cx,cy+R*.68+f*1.35,num(v)+' ('+num(Math.round(k*100))+'٪)','middle','font-weight="bold"');
    });
  } else if(round){
    const vals=series[0].map(v=>Math.max(0,v)),sum=vals.reduce((a,b)=>a+b,0)||1;
    const cx=W/2,cy=(top+bottom)/2,R=Math.max(20,Math.min(W,bottom-top)/2-8),r=o.type=='donut'?R*Math.min(90,o.hole)/100:0;
    const pt=(a,rad)=>`${cx+rad*Math.sin(a)},${cy-rad*Math.cos(a)}`;
    let a=0;
    vals.forEach((v,i)=>{if(!v)return;const b=a+Math.min(v/sum*Math.PI*2,Math.PI*1.9999),big=b-a>Math.PI?1:0;
      s+=`<path class="arya-chart-point" data-chart-index="${i}" fill="${paint(i)}" stroke="${o.bg}" d="M${pt(a,R)}A${R},${R} 0 ${big} 1 ${pt(b,R)}L${pt(b,r)}${r?`A${r},${r} 0 ${big} 0 ${pt(a,r)}`:''}Z"><title>${esc(labels[i])}: ${num(v)}</title></path>`;
      if(o.values){const [x,y]=pt((a+b)/2,(R+(r||R*.3))/2).split(',');s+=text(x,y,num(v/sum*100)+'٪','middle')}
      a=b});
  } else {
    const stacked=o.type=='stacked';
    const all=stacked?labels.flatMap((_,i)=>[series.reduce((a,v)=>a+Math.max(0,v[i]),0),series.reduce((a,v)=>a+Math.min(0,v[i]),0)]):series.flat();
    let lo=o.min!==''?+latin(o.min):Math.min(0,...all),hi=o.max!==''?+latin(o.max):Math.max(0,...all);
    if(!(hi>lo))hi=lo+1;
    const raw=(hi-lo)/5,mag=10**Math.floor(Math.log10(raw)),tick=[1,2,5,10].find(m=>m*mag>=raw)*mag;
    lo=o.min!==''?lo:Math.floor(lo/tick)*tick;hi=o.max!==''?hi:Math.ceil(hi/tick)*tick;
    const ratio=v=>(Math.max(lo,Math.min(hi,v))-lo)/(hi-lo);
    const n=labels.length,order=i=>o.rtl?n-1-i:i;

    if(o.type=='radar'){
      const cx=W/2,cy=(top+bottom)/2,R=Math.max(20,Math.min(W,bottom-top)/2-f*2);
      const pt=(i,k)=>{const a=i/n*Math.PI*2*(o.rtl?-1:1);return[cx+R*k*Math.sin(a),cy-R*k*Math.cos(a)]};
      if(o.showGrid)for(let k=.2;k<=1.001;k+=.2)s+=`<polygon fill="none" stroke="${o.grid}" points="${labels.map((_,i)=>pt(i,k))}"/>`;
      labels.forEach((l,i)=>{const[x,y]=pt(i,1.13);s+=text(x,y+4,l)});
      series.forEach((v,j)=>{s+=`<polygon fill="${paint(j)}" fill-opacity="${o.fill/100}" stroke="${paint(j)}" stroke-width="${o.line}" points="${v.map((x,i)=>pt(i,ratio(x)))}"/>`;
        if(o.values)v.forEach((x,i)=>{const[a,b]=pt(i,ratio(x));s+=text(a,b-4,num(x))})});
    } else {
      const flat=o.type=='hbar';
      const L=f*(flat?7:5)+(o.yTitle?f*1.5:0),Rt=W-12,T=top+6,B=bottom-f*2-(o.xTitle?f*1.6:0);
      for(let v=Math.ceil(lo/tick)*tick;v<=hi+tick/1e6;v+=tick){
        if(flat){const x=o.rtl?Rt-ratio(v)*(Rt-L):L+ratio(v)*(Rt-L);
          if(o.showGrid)s+=`<path stroke="${o.grid}" d="M${x},${T}V${B}"/>`;s+=text(x,B+f*1.4,num(v))}
        else{const y=B-ratio(v)*(B-T);
          if(o.showGrid)s+=`<path stroke="${o.grid}" d="M${L},${y}H${Rt}"/>`;s+=text(L-6,y+4,num(v),'end')}
      }
      const band=(flat?B-T:Rt-L)/n,inner=band*(1-Math.min(90,o.gap)/100),zero=ratio(0);
      labels.forEach((l,i)=>{const c=(flat?T+(i+.5)*band:L+(order(i)+.5)*band);
        s+=flat?text(L-6,c+4,l,'end'):text(c,B+f*1.4,l)});
      if(['bar','stacked','hbar'].includes(o.type)){
        const bw=stacked?inner:inner/series.length;
        labels.forEach((_,i)=>{let up=0,down=0;series.forEach((vals,j)=>{
          const v=vals[i];let a=0,b=v;
          if(stacked){a=v<0?down:up;b=a+v;v<0?down=b:up=b}
          const p=stacked?ratio(a):zero,q=ratio(b),lowK=Math.min(p,q),size=Math.abs(q-p);
          const off=-inner/2+(stacked?0:(o.rtl&&!flat?series.length-1-j:j)*bw);
          let x,y,w,h;
          if(flat){w=size*(Rt-L);h=bw;y=T+(i+.5)*band+off;x=o.rtl?Rt-(lowK+size)*(Rt-L):L+lowK*(Rt-L)}
          else{w=bw;h=size*(B-T);x=L+(order(i)+.5)*band+off;y=B-(lowK+size)*(B-T)}
          s+=`<rect class="arya-chart-point" data-chart-index="${i}" x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" rx="${Math.min(o.radius,w/2,h/2)}" fill="${paint(j)}"><title>${esc(labels[i])} - ${esc(names[j])}: ${num(v)}</title></rect>`;
          if(o.values)s+=text(x+w/2,flat||stacked?y+h/2+4:y-4,num(v));
        })});
      } else {
        series.forEach((vals,j)=>{
          const p=vals.map((v,i)=>[L+(order(i)+.5)*band,B-ratio(v)*(B-T)]);
          let d='M'+p[0];
          for(let i=1;i<p.length;i++){const m=(p[i-1][0]+p[i][0])/2;d+=o.smooth?`C${m},${p[i-1][1]} ${m},${p[i][1]} ${p[i]}`:'L'+p[i]}
          if(o.type=='area')s+=`<path fill="${paint(j)}" fill-opacity="${o.fill/100}" d="${d}L${p[n-1][0]},${B-zero*(B-T)}L${p[0][0]},${B-zero*(B-T)}Z"/>`;
          if(o.type!='scatter')s+=`<path fill="none" stroke="${paint(j)}" stroke-width="${o.line}" d="${d}"/>`;
          p.forEach(([x,y],i)=>{s+=`<circle class="arya-chart-point" data-chart-index="${i}" cx="${x}" cy="${y}" r="${Math.max(0,o.dot)}" fill="${paint(j)}"><title>${esc(names[j])}: ${num(displaySeries?.[j]?.[i]??vals[i])}</title></circle>`;if(o.values)s+=text(x,y-8,num(displaySeries?.[j]?.[i]??vals[i]))});
        });
      }
      if(o.xTitle)s+=text((L+Rt)/2,B+f*3,o.xTitle);
      if(o.yTitle)s+=text(f,(T+B)/2,o.yTitle,'middle',`transform="rotate(-90 ${f} ${(T+B)/2})"`);
    }
  }
  target.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Segoe UI,Tahoma,sans-serif" font-size="${f}" fill="${esc(o.fg)}"><defs>${gradientDefs}</defs><rect width="100%" height="100%" fill="${esc(o.bg)}"/>${s}</svg>`;
 const svg=target.querySelector('svg');
 bindChartTooltips(svg,target);
 const onSelect=options.onSelect||(inputData&&typeof inputData==='object'?inputData.onSelect:null);
 if(svg&&typeof onSelect==='function')svg.querySelectorAll('[data-chart-index]').forEach(node=>{node.style.cursor='pointer';node.addEventListener('click',()=>onSelect(Number(node.getAttribute('data-chart-index'))))});
 return svg;
}

const originalRender=renderChart;
const themedCharts=new Map();
const chartRegistry=new Map();
const globalStorageKey='arya.chart.settings.global.v1';
const chartStorageKey='arya.chart.settings.charts.v1';
const chartTypes={bar:'ستونی',stacked:'ستونی انباشته',hbar:'میله‌ای افقی',line:'خطی',area:'مساحتی',scatter:'نقطه‌ای',pie:'دایره‌ای',donut:'حلقه‌ای',radar:'راداری',gauge:'گیج'};
const globalKeys=['font','c0','c1','c2','c3','c4','c5','bg','fg','grid','legend','showGrid','values','persian','rtl','smooth','radius','gap','line','dot','fill','hole','low','mid','customPalette','customSurface','themeAware','gradient'];
let generatedChartId=0;
let storageAdapter=null,controlsAdapter=null;
function configureChartEngine(options={}){
 if(Object.prototype.hasOwnProperty.call(options,'storage'))storageAdapter=options.storage||null;
 if(Object.prototype.hasOwnProperty.call(options,'controls'))controlsAdapter=options.controls||null;
 return {version:'1.4.2'};
}
function activeStorage(){
 if(storageAdapter)return storageAdapter;
 try{return typeof localStorage!=='undefined'?localStorage:null}catch(e){return null}
}
function readJson(key,fallback){try{const storage=activeStorage();return JSON.parse(storage?.getItem?.(key)||'null')||fallback}catch(e){return fallback}}
function writeJson(key,value){try{const storage=activeStorage();if(!storage?.setItem)return false;storage.setItem(key,JSON.stringify(value));return true}catch(e){return false}}
function refreshChartControls(dialog){
 if(typeof controlsAdapter?.refresh==='function'){controlsAdapter.refresh(dialog);return}
 if(typeof window!=='undefined'){
  window.AryaModernControls?.refresh?.(dialog);
  window.AryaModernControlsV2?.refresh?.(dialog);
 }
}
function chartKey(target){if(target.id)return target.id;if(!target.dataset.aryaChartId)target.dataset.aryaChartId='chart-'+(++generatedChartId);return target.dataset.aryaChartId}
function chartPrefs(){return readJson(chartStorageKey,{})}
function globalPrefs(){return readJson(globalStorageKey,{})}
function cleanOptions(source){const result={};Object.keys(defaults).forEach(key=>{if(source&&source[key]!==undefined&&typeof source[key]!=='function')result[key]=source[key]});return result}
function renderRegistered(target,entry,previewPrefs){
 const key=chartKey(target),all=chartPrefs(),global=globalPrefs(),local=previewPrefs||all[key]||{},globalOptions={};
 target.classList.add('arya-chart-surface');
 globalKeys.forEach(k=>{if(global[k]!==undefined)globalOptions[k]=global[k]});
 const effective={...entry.options,...globalOptions,...local};
 const svg=originalRender(target,effective,entry.inputData);
 themedCharts.set(target,{options:{...effective},inputData:entry.inputData});
 attachSettingsButton(target,key);
 const dialog=document.getElementById('aryaChartSettingsDialog');if(activeChartTarget===target&&dialog)syncChartControlTheme(target,dialog);
 return svg;
}
function ensureChartSettingsUi(){
 if(!document.getElementById('arya-chart-settings-style')){
  const style=document.createElement('style');style.id='arya-chart-settings-style';
 style.textContent=".arya-chart-surface{background:var(--arya-control-bg);color:var(--arya-control-ink);border-color:var(--arya-control-border)}.arya-chart-tooltip{position:fixed;z-index:2147483647;display:none;max-width:min(320px,calc(100vw - 24px));padding:7px 10px;border:1px solid var(--arya-control-border);border-radius:8px;background:var(--arya-control-bg);color:var(--arya-control-ink);box-shadow:0 8px 24px color-mix(in srgb,var(--arya-control-ink) 18%,transparent);font:inherit;font-size:12px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;pointer-events:none}.arya-chart-settings-trigger{position:absolute!important;z-index:8;inset-block-start:5px;inset-inline-end:5px;width:29px;height:29px;min-height:29px;padding:0!important;border:1px solid var(--arya-control-border)!important;border-radius:8px!important;background:var(--arya-control-bg)!important;color:var(--arya-control-ink)!important;box-shadow:0 2px 8px color-mix(in srgb,var(--arya-control-ink) 12%,transparent);display:grid;place-items:center;cursor:pointer;opacity:.72;transition:opacity .15s,transform .15s}.arya-chart-settings-trigger:hover,.arya-chart-settings-trigger:focus-visible{opacity:1;transform:translateY(-1px);outline:2px solid var(--arya-control-accent);outline-offset:1px}.arya-chart-settings-trigger svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.arya-chart-settings-dialog{width:min(920px,calc(100vw - 24px));max-width:920px;max-height:min(90vh,900px);padding:0;border:1px solid var(--arya-control-border);border-radius:16px;background:var(--arya-control-bg);color:var(--arya-control-ink);box-shadow:0 24px 80px color-mix(in srgb,var(--arya-control-ink) 32%,transparent)}.arya-chart-settings-dialog::backdrop{background:color-mix(in srgb,var(--arya-control-ink) 55%,transparent);backdrop-filter:blur(3px)}.arya-chart-settings-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-bottom:1px solid var(--arya-control-border);background:var(--arya-control-soft)}.arya-chart-settings-head h2{margin:0;font-size:16px}.arya-chart-settings-head p{margin:4px 0 0;color:var(--arya-control-muted);font-size:11px}.arya-chart-settings-close{width:34px;height:34px;min-height:34px;border:1px solid var(--arya-control-border);border-radius:9px;background:var(--arya-control-bg);color:var(--arya-control-ink);font-size:20px;cursor:pointer}.arya-chart-settings-body{padding:14px 18px;overflow:auto;max-height:calc(90vh - 150px)}.arya-chart-settings-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.arya-chart-settings-group{min-width:0;padding:12px;border:1px solid var(--arya-control-border);border-radius:12px;background:var(--arya-control-bg);color:var(--arya-control-ink)}.arya-chart-settings-group h3{margin:0 0 10px;font-size:12px;color:var(--arya-control-accent)}.arya-chart-settings-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.arya-chart-settings-field{min-width:0;display:grid;gap:5px;font-size:10px;color:var(--arya-control-muted)}.arya-chart-settings-field.wide{grid-column:1/-1}.arya-chart-settings-field input:not([type=checkbox]):not([type=color]),.arya-chart-settings-field select{box-sizing:border-box;width:100%;min-width:0;height:34px;padding:5px 8px;border:1px solid var(--arya-control-border);border-radius:8px;background:var(--arya-control-bg);color:var(--arya-control-ink);font:inherit;font-size:11px}.arya-chart-settings-field input[data-chart-setting^=c],.arya-chart-settings-field input[data-chart-setting=bg],.arya-chart-settings-field input[data-chart-setting=fg],.arya-chart-settings-field input[data-chart-setting=grid]{direction:ltr;font-family:monospace;text-align:left}.arya-chart-settings-field.check{display:flex;align-items:center;gap:8px;min-height:34px;color:var(--arya-control-ink)}.arya-chart-settings-field.check input{width:16px;height:16px;accent-color:var(--arya-control-accent)}.arya-chart-settings-footer{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:12px 18px;border-top:1px solid var(--arya-control-border);background:var(--arya-control-soft)}.arya-chart-settings-actions{display:flex;gap:7px;flex-wrap:wrap}.arya-chart-settings-dialog button{font:inherit;font-size:11px}.arya-chart-settings-action{min-height:34px;padding:0 11px;border:1px solid var(--arya-control-border);border-radius:8px;background:var(--arya-control-bg);color:var(--arya-control-ink);cursor:pointer}.arya-chart-settings-action.primary{border-color:var(--arya-control-accent);background:var(--arya-control-accent);color:var(--arya-control-on-accent)}.arya-chart-settings-status{font-size:10px;color:var(--arya-control-muted)}@media(max-width:760px){.arya-chart-settings-grid{grid-template-columns:1fr}.arya-chart-settings-body{padding:10px}.arya-chart-settings-head,.arya-chart-settings-footer{padding:11px}.arya-chart-settings-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}";
 
 // وضعیت: C2؛ در نمایش موبایل، سربرگ و نوار دکمه‌ها ثابت می‌مانند و فقط بدنه تنظیمات اسکرول می‌شود.
 style.textContent+=' .arya-chart-settings-dialog:not([open]){display:none}.arya-chart-settings-dialog[open]{display:flex;flex-direction:column;box-sizing:border-box;max-height:100dvh;overflow:hidden}.arya-chart-settings-head,.arya-chart-settings-footer{flex:0 0 auto}.arya-chart-settings-body{flex:1 1 auto;min-height:0;max-height:none;overflow:auto}@media(max-width:600px){.arya-chart-settings-dialog[open]{width:calc(100vw - 16px);max-width:calc(100vw - 16px);max-height:100dvh;margin:auto;border-radius:12px}.arya-chart-settings-body{min-height:0;overscroll-behavior:contain}.arya-chart-settings-footer{gap:6px;padding:8px}.arya-chart-settings-actions{gap:5px}.arya-chart-settings-action{padding:0 8px;min-height:32px}}'; style.textContent+='.arya-chart-settings-trigger{box-sizing:border-box!important;position:absolute!important;inset-block-start:5px!important;top:5px!important;right:5px!important;left:auto!important;display:grid!important;place-items:center!important;flex:0 0 29px!important;width:29px!important;min-width:29px!important;max-width:29px!important;height:29px!important;min-height:29px!important;max-height:29px!important;aspect-ratio:1/1!important;padding:0!important;margin:0!important;line-height:1!important;font-size:0!important;writing-mode:horizontal-tb!important;white-space:normal!important;transform:none!important;}.arya-chart-settings-trigger svg{display:block!important;width:16px!important;height:16px!important;max-width:16px!important;max-height:16px!important;}.arya-chart-settings-field{min-width:0!important;}.arya-chart-settings-field>.arya-modern-field{box-sizing:border-box!important;width:100%!important;min-width:0!important;height:38px!important;min-height:38px!important;max-height:38px!important;}.arya-chart-settings-field>.arya-modern-combo{width:100%!important;min-width:0!important;}.arya-chart-settings-field.check{display:flex!important;align-items:center!important;gap:8px!important;}.arya-chart-settings-field.check .arya-modern-choice{flex:0 0 18px!important;width:18px!important;height:18px!important;min-width:18px!important;min-height:18px!important;margin:0!important;}.arya-chart-settings-dialog button.arya-modern-button{box-sizing:border-box!important;min-width:0!important;min-height:34px!important;max-width:100%!important;writing-mode:horizontal-tb!important;}.arya-chart-settings-dialog .arya-chart-settings-close.arya-modern-button{width:34px!important;height:34px!important;min-width:34px!important;max-width:34px!important;padding:0!important;flex:0 0 34px!important;}.arya-chart-settings-dialog .arya-chart-settings-action.arya-modern-button{padding:0 11px!important;}';
  document.head.appendChild(style);
 }
 if(document.getElementById('aryaChartSettingsDialog'))return;
 const dialog=document.createElement('dialog');dialog.id='aryaChartSettingsDialog';dialog.className='arya-chart-settings-dialog';
 const field=(key,label,type,wide,extra)=>{
  const isColor=type==='color',nativeType=isColor?'text':(type||'number');
  const attrs=isColor?'maxlength="7" placeholder="#2563eb" autocapitalize="off" spellcheck="false"':(extra||'');
  const inputKind=nativeType==='number'?( /\\bstep="(?:0?\\.\\d+|any)"/.test(attrs)?'decimal':'integer'):nativeType;return '<label class="arya-chart-settings-field'+(wide?' wide':'')+'">'+label+'<input data-chart-setting="'+key+'" data-arya-type="'+inputKind+'" type="'+nativeType+'" '+attrs+'></label>';
 };
 const check=(key,label)=>'<label class="arya-chart-settings-field check"><input data-chart-setting="'+key+'" type="checkbox">'+label+'</label>';
 const select=(key,label,choices,wide)=>'<label class="arya-chart-settings-field'+(wide?' wide':'')+'">'+label+'<select data-chart-setting="'+key+'">'+choices+'</select></label>';
 const typeOptions=Object.keys(chartTypes).map(v=>'<option value="'+v+'">'+chartTypes[v]+'</option>').join('');
 const legendOptions='<option value="bottom">پایین</option><option value="top">بالا</option><option value="none">مخفی</option>';
 let palette='';for(let i=0;i<6;i++)palette+=field('c'+i,'رنگ سری '+(i+1),'color');
 dialog.innerHTML='<div class="arya-chart-settings-head"><div><h2>شخصی‌سازی پیشرفته نمودار</h2><p>تنظیمات اختصاصی، رنگ، اندازه، محورها و رفتار نمودار</p></div><button type="button" class="arya-chart-settings-close" data-chart-close aria-label="بستن">×</button></div>'+
 '<div class="arya-chart-settings-body"><div class="arya-chart-settings-grid">'+
 '<section class="arya-chart-settings-group"><h3>نوع و ابعاد</h3><div class="arya-chart-settings-fields">'+select('type','نوع نمودار',typeOptions,true)+field('title','عنوان نمودار','text',true)+field('width','عرض نمودار','number',false,'min="240" max="2400" step="10"')+field('height','ارتفاع نمودار','number',false,'min="200" max="1600" step="10"')+field('font','اندازه قلم','number',false,'min="8" max="30" step="1"')+select('legend','جایگاه راهنما',legendOptions)+'</div></section>'+
 '<section class="arya-chart-settings-group"><h3>رنگ و پوسته</h3><div class="arya-chart-settings-fields">'+check('themeAware','هماهنگی خودکار با پوسته')+check('customPalette','استفاده از رنگ‌های اختصاصی')+check('gradient','استفاده از گرادیانت رنگ')+palette+field('bg','رنگ پس‌زمینه','color')+field('fg','رنگ متن','color')+field('grid','رنگ خطوط راهنما','color')+check('customSurface','پس‌زمینه و متن اختصاصی')+'</div></section>'+
 '<section class="arya-chart-settings-group"><h3>محورها و داده‌ها</h3><div class="arya-chart-settings-fields">'+field('xTitle','عنوان محور افقی','text',true)+field('yTitle','عنوان محور عمودی','text',true)+field('min','کمینه محور','text')+field('max','بیشینه محور','text')+check('showGrid','نمایش خطوط راهنما')+check('values','نمایش مقدار روی نمودار')+check('persian','نمایش ارقام فارسی')+check('rtl','چیدمان راست‌به‌چپ')+'</div></section>'+
 '<section class="arya-chart-settings-group"><h3>جزئیات ترسیم</h3><div class="arya-chart-settings-fields">'+check('smooth','خطوط منحنی')+field('radius','گردی گوشه ستون','number',false,'min="0" max="30"')+field('gap','فاصله ستون‌ها ٪','number',false,'min="0" max="90"')+field('line','ضخامت خط','number',false,'min="1" max="12" step=".5"')+field('dot','اندازه نقطه','number',false,'min="0" max="16" step=".5"')+field('fill','شفافیت سطح ٪','number',false,'min="0" max="100"')+field('hole','اندازه حفره نمودار حلقه‌ای ٪','number',false,'min="0" max="90"')+field('low','مرز پایین گیج ٪','number',false,'min="0" max="100"')+field('mid','مرز میانی گیج ٪','number',false,'min="0" max="100"')+'</div></section>'+
 '</div></div><div class="arya-chart-settings-footer"><span class="arya-chart-settings-status" data-chart-status></span><div class="arya-chart-settings-actions">'+
 '<button type="button" class="arya-chart-settings-action" data-chart-reset>بازنشانی این نمودار</button><button type="button" class="arya-chart-settings-action" data-chart-export>خروجی تنظیمات</button><button type="button" class="arya-chart-settings-action" data-chart-import>ورود تنظیمات</button><button type="button" class="arya-chart-settings-action" data-chart-all>اعمال ظاهر به همه نمودارها</button><button type="button" class="arya-chart-settings-action primary" data-chart-save>ذخیره این نمودار</button>'+
 '</div><input type="file" accept="application/json,.json" data-chart-file hidden></div>';
 dialog.querySelector('[data-chart-file]').setAttribute('data-arya-internal','true');
 document.body.appendChild(dialog);
}
function attachSettingsButton(target,key){
 if(!target||!target.isConnected)return;
 ensureChartSettingsUi();
 target.style.position=target.style.position||'relative';
 if(target.querySelector(':scope > .arya-chart-settings-trigger'))return;
 const button=document.createElement('button');button.type='button';button.className='arya-chart-settings-trigger';
 button.title='شخصی‌سازی نمودار';button.setAttribute('aria-label','تنظیمات و شخصی‌سازی نمودار');button.setAttribute('data-arya-internal','true');
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z"/></svg>';
 button.addEventListener('click',()=>openChartSettings(target,key));target.appendChild(button);
}
let activeChartTarget=null,activeChartKey=null,activeChartDraft=null;
function settingValue(key,value){
 if(['type','title','xTitle','yTitle','min','max'].includes(key))return value;
 if(['themeAware','customPalette','customSurface','showGrid','values','persian','rtl','smooth','gradient'].includes(key))return !!value;
 if(['c0','c1','c2','c3','c4','c5','bg','fg','grid'].includes(key))return String(value||defaults[key]);
 return Number(value);
}
function refreshChartSettingsForm(draft){
 const dialog=document.getElementById('aryaChartSettingsDialog');
 dialog.querySelectorAll('[data-chart-setting]').forEach(input=>{
  const key=input.dataset.chartSetting,value=draft[key]===undefined?defaults[key]:draft[key];
  if(input.type==='checkbox'){
   input.checked=!!value;input.setAttribute('aria-checked',String(!!value));
   return;
  }
  input.value=value??'';
  const textHost=input.closest('.arya-modern-field');
  if(textHost){
   textHost.classList.toggle('has-value',!!input.value);
   const clear=textHost.querySelector('.arya-clear');if(clear)clear.disabled=!input.value;
  }
  if(input.tagName==='SELECT'){
   const combo=input.closest('.arya-modern-combo')?.querySelector('.arya-combo-input');
   if(combo){combo.value=input.selectedIndex>=0?(input.options[input.selectedIndex]?.text||''):'';combo.placeholder=input.value?'':'انتخاب کنید'}
  }
 });
}
function renderActiveChartPreview(){const entry=chartRegistry.get(activeChartTarget);if(entry)renderRegistered(activeChartTarget,entry,activeChartDraft)}
function downloadJson(value,name){
 const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function openChartSettings(target,key){
 ensureChartSettingsUi();activeChartTarget=target;activeChartKey=key;
 const settingsDialog=document.getElementById('aryaChartSettingsDialog');
 syncChartControlTheme(target,settingsDialog);
 refreshChartControls(settingsDialog);
 const entry=chartRegistry.get(target),all=chartPrefs();
 activeChartDraft={...defaults,...entry.options,...globalPrefs(),...(all[key]||{})};
 refreshChartSettingsForm(activeChartDraft);
 const dialog=document.getElementById('aryaChartSettingsDialog');
 dialog.querySelector('[data-chart-status]').textContent='تنظیمات اختصاصی برای این نمودار ذخیره می‌شود.';
 if(!dialog.open)dialog.showModal();
}
function persistActiveChart(){
 const all=chartPrefs();all[activeChartKey]=cleanOptions(activeChartDraft);
 if(!writeJson(chartStorageKey,all))return false;
 const entry=chartRegistry.get(activeChartTarget);if(entry)renderRegistered(activeChartTarget,entry);
 return true;
}
function sanitizeImportedOptions(source){
 const clean={};
 if(!source||typeof source!=='object')return clean;
 const strings=['title','xTitle','yTitle','min','max'];
 strings.forEach(k=>{if(typeof source[k]==='string')clean[k]=source[k].slice(0,160)});
 if(Object.prototype.hasOwnProperty.call(chartTypes,source.type))clean.type=source.type;
 if(['bottom','top','none'].includes(source.legend))clean.legend=source.legend;
 ['themeAware','customPalette','customSurface','showGrid','values','persian','rtl','smooth','gradient'].forEach(k=>{if(typeof source[k]==='boolean')clean[k]=source[k]});
 ['c0','c1','c2','c3','c4','c5','bg','fg','grid'].forEach(k=>{if(typeof source[k]==='string'&&/^#[0-9a-f]{6}$/i.test(source[k]))clean[k]=source[k]});
 const ranges={width:[240,2400],height:[200,1600],font:[8,30],radius:[0,30],gap:[0,90],line:[1,12],dot:[0,16],fill:[0,100],hole:[0,90],low:[0,100],mid:[0,100]};
 Object.keys(ranges).forEach(k=>{const n=Number(source[k]),r=ranges[k];if(Number.isFinite(n))clean[k]=Math.max(r[0],Math.min(r[1],n))});
 return clean;
}
function bindChartSettingsUi(){
 ensureChartSettingsUi();const dialog=document.getElementById('aryaChartSettingsDialog');
 if(dialog.dataset.bound)return;dialog.dataset.bound='true';
 const update=e=>{
  const input=e.target.closest('[data-chart-setting]');if(!input||!activeChartDraft)return;
  const key=input.dataset.chartSetting,raw=input.type==='checkbox'?input.checked:input.value;
  if(['c0','c1','c2','c3','c4','c5','bg','fg','grid'].includes(key)&&!/^#[0-9a-f]{6}$/i.test(String(raw)))return;
  activeChartDraft[key]=settingValue(key,raw);
  if(/^c[0-5]$/.test(key))activeChartDraft.customPalette=true;
  if(['bg','fg','grid'].includes(key))activeChartDraft.customSurface=true;
  renderActiveChartPreview();
 };
 dialog.addEventListener('input',update);dialog.addEventListener('change',update);
 dialog.querySelector('[data-chart-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{
  if(activeChartTarget){const entry=chartRegistry.get(activeChartTarget);if(entry)renderRegistered(activeChartTarget,entry)}
 });
 dialog.querySelector('[data-chart-save]').addEventListener('click',()=>{
  const ok=persistActiveChart();dialog.querySelector('[data-chart-status]').textContent=ok?'تنظیمات این نمودار ذخیره شد.':'ذخیره تنظیمات در این مرورگر ممکن نشد.';
 });
 dialog.querySelector('[data-chart-reset]').addEventListener('click',()=>{
  const all=chartPrefs();delete all[activeChartKey];writeJson(chartStorageKey,all);
  activeChartDraft={...defaults,...chartRegistry.get(activeChartTarget).options,...globalPrefs()};
  refreshChartSettingsForm(activeChartDraft);renderActiveChartPreview();
  dialog.querySelector('[data-chart-status]').textContent='تنظیمات اختصاصی این نمودار بازنشانی شد.';
 });
 dialog.querySelector('[data-chart-all]').addEventListener('click',()=>{
  const global={};globalKeys.forEach(k=>{if(activeChartDraft[k]!==undefined)global[k]=activeChartDraft[k]});
  const ok=writeJson(globalStorageKey,global);
  for(const [target,entry] of chartRegistry)if(target.isConnected)renderRegistered(target,entry);
  dialog.querySelector('[data-chart-status]').textContent=ok?'ظاهر انتخاب‌شده برای همه نمودارها اعمال شد.':'ذخیره تنظیمات سراسری ممکن نشد.';
 });
 dialog.querySelector('[data-chart-export]').addEventListener('click',()=>downloadJson({version:1,global:globalPrefs(),charts:chartPrefs()},'arya-chart-settings.json'));
 dialog.querySelector('[data-chart-import]').addEventListener('click',()=>dialog.querySelector('[data-chart-file]').click());
 dialog.querySelector('[data-chart-file]').addEventListener('change',e=>{
  const file=e.target.files&&e.target.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{
   try{
    const parsed=JSON.parse(String(reader.result||'{}'));if(parsed.version!==1)throw new Error('نسخه فایل تنظیمات پشتیبانی نمی‌شود.');
    writeJson(globalStorageKey,sanitizeImportedOptions(parsed.global||{}));
    const safeCharts={};Object.entries(parsed.charts||{}).forEach(([key,value])=>{if(typeof key==='string'&&key.length<=180)safeCharts[key]=sanitizeImportedOptions(value)});
    writeJson(chartStorageKey,safeCharts);
    for(const [target,entry] of chartRegistry)if(target.isConnected)renderRegistered(target,entry);
    const all=chartPrefs();activeChartDraft={...defaults,...chartRegistry.get(activeChartTarget).options,...globalPrefs(),...(all[activeChartKey]||{})};
    refreshChartSettingsForm(activeChartDraft);dialog.querySelector('[data-chart-status]').textContent='تنظیمات وارد و روی نمودارها اعمال شد.';
   }catch(error){dialog.querySelector('[data-chart-status]').textContent='فایل تنظیمات معتبر نیست: '+error.message}
  };
  reader.readAsText(file);e.target.value='';
 });
}
function renderThemedChart(target,options={},inputData=''){
 if(!target)return null;
 const key=chartKey(target),entry={options:{...options},inputData};chartRegistry.set(target,entry);
 bindChartSettingsUi();return renderRegistered(target,entry);
}
function cloneChartValue(value){
 if(Array.isArray(value))return value.map(cloneChartValue);
 if(value&&typeof value==='object'){const copy={};Object.keys(value).forEach(key=>copy[key]=cloneChartValue(value[key]));return copy}
 return value;
}
function getChart(target){
 const entry=chartRegistry.get(target);
 return entry?{options:cloneChartValue(entry.options),data:cloneChartValue(entry.inputData)}:null;
}
function setChart(target,patch={}){
 const entry=chartRegistry.get(target);if(!entry||!patch||typeof patch!=='object')return null;
 const next={...entry.options};
 Object.keys(defaults).forEach(key=>{if(patch[key]!==undefined&&typeof patch[key]!=='function')next[key]=patch[key]});
 if(typeof patch.onSelect==='function')next.onSelect=patch.onSelect;
 entry.options=next;return renderRegistered(target,entry);
}
function updateChartData(target,data){
 const entry=chartRegistry.get(target);if(!entry)return null;
 entry.inputData=data;return renderRegistered(target,entry);
}
function resizeChart(target,width,height){
 const entry=chartRegistry.get(target);if(!entry)return null;
 const patch={};
 if(Number.isFinite(Number(width))&&Number(width)>0)patch.width=Number(width);
 if(Number.isFinite(Number(height))&&Number(height)>0)patch.height=Number(height);
 return setChart(target,patch);
}
function destroyChart(target){
 if(!target||!chartRegistry.has(target))return false;
 if(activeChartTarget===target){
  activeChartTarget=null;activeChartKey=null;activeChartDraft=null;
  const dialog=document.getElementById('aryaChartSettingsDialog');if(dialog?.open)dialog.close();
 }
 target.querySelector(':scope > .arya-chart-settings-trigger')?.remove();
 chartRegistry.delete(target);themedCharts.delete(target);target.replaceChildren();
 return true;
}
function refreshThemedCharts(){
 for(const [target,entry] of chartRegistry){
  if(!target||!target.isConnected){chartRegistry.delete(target);themedCharts.delete(target);continue}
  renderRegistered(target,entry);
 }
}
if(typeof MutationObserver!=='undefined'&&typeof document!=='undefined'){
 const themeObserver=new MutationObserver(records=>{
  if(!records.some(r=>r.attributeName==='data-theme'||r.attributeName==='data-skin'))return;
  refreshThemedCharts();
 });
 themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-skin']});
 const systemScheme=window.matchMedia?.('(prefers-color-scheme: dark)');
 if(systemScheme?.addEventListener)systemScheme.addEventListener('change',refreshThemedCharts);
 else if(systemScheme?.addListener)systemScheme.addListener(refreshThemedCharts);
}
window.AryaChartEngine={version:'1.4.2',defaults,configure:configureChartEngine,init:renderThemedChart,render:renderThemedChart,get:getChart,set:setChart,updateData:updateChartData,resize:resizeChart,destroy:destroyChart};
})();