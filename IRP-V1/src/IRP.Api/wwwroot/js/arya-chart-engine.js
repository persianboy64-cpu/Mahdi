/* وضعیت: موتور مشترک نمودارهای آریا؛ اصلاح ابعاد و رنگ‌بندی گیج و هماهنگی رنگ نمودارهای داشبورد با تم روشن/تاریک و پوسته فعال، با تأیید مالک پروژه در ۱۴۰۵/۱۰/۰۲. تغییر بعدی نیازمند تأیید جداگانه است. */
(()=>{"use strict";
const defaults={type:'bar',title:'گزارش کارکرد',xTitle:'',yTitle:'',width:640,height:400,font:13,c0:'#2563eb',c1:'#f59e0b',c2:'#10b981',c3:'#ef4444',c4:'#8b5cf6',c5:'#06b6d4',bg:'#ffffff',fg:'#344054',grid:'#e4e7ec',legend:'bottom',showGrid:true,values:false,persian:true,rtl:true,smooth:false,radius:4,gap:25,line:3,dot:4,fill:25,hole:55,low:25,mid:50,min:'',max:''};
const latin=s=>String(s??'').replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function parseChartData(input){
 if(input&&typeof input==='object'&&Array.isArray(input.labels)&&Array.isArray(input.series))return {names:Array.isArray(input.names)?input.names:input.series.map((_,i)=>'سری '+(i+1)),labels:input.labels.map(x=>String(x??'')),series:input.series.map(row=>row.map(v=>Number(latin(String(v??'')))||0))};
 const rows=String(input??'').trim().split('\n').filter(Boolean).map(r=>r.split(/[\t,،]/).map(c=>c.trim()));
 if(rows.length<2)return {names:[],labels:[],series:[]};
 const names=rows[0].slice(1,7),body=rows.slice(1,101);
 return {names,labels:body.map(r=>r[0]||''),series:names.map((_,s)=>body.map(r=>Number(latin(r[s+1]||''))||0))};
}
function renderChart(target,options={},inputData=''){
 const o={...defaults,...options};
 if(o.themeAware&&typeof document!=='undefined'){
  const css=getComputedStyle(document.documentElement),read=(name,fallback)=>css.getPropertyValue(name).trim()||fallback;
  const palette=[read('--blue','#4778f5'),read('--cyan','#2bb6bd'),read('--green','#149b72'),read('--amber','#c58a27'),read('--red','#d85c65'),read('--muted','#758198')];
  palette.forEach((value,i)=>o['c'+i]=value);
  if(o.type==='gauge'){o.c1=read('--amber','#c58a27');o.c2=read('--green','#149b72');o.c3=read('--red','#d85c65')}
  o.bg=read('--surface','#ffffff');o.fg=read('--ink','#17243a');o.grid=read('--line','#e8edf4');
 }
 const {names,labels,series}=parseChartData(inputData);
 const num=v=>(+v.toFixed(2)).toLocaleString(o.persian?'fa-IR':'en-US');
 const color=i=>o['c'+i%6];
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
      s+=`<rect x="${x+step/2-14}" y="${y-9}" width="10" height="10" rx="3" fill="${color(i)}"/>`+text(x-7,y,n)});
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
      const arc=(a,b,c)=>b>a?`<path fill="none" stroke="${c}" stroke-width="${Math.max(3,R*.13)}" stroke-linecap="round" d="M${pt(a,R)}A${R},${R} 0 ${(b-a)*240>180?1:0} 1 ${pt(b,R)}"/>`:'';
      const low=Math.max(0,Math.min(100,o.low))/100,mid=Math.max(low,Math.min(1,o.mid/100));
      // در گیج مصرف، مصرف کم سبز و مصرف نزدیک سقف قرمز نمایش داده می‌شود.
      s+=arc(0,low,o.c2)+arc(low,mid,o.c1)+arc(mid,1,o.c3);
      for(let t=0;t<=8;t++)s+=`<path stroke="${o.fg}" stroke-width="${t%4?1:2.5}" d="M${pt(t/8,R*.86)}L${pt(t/8,R*(t%4?.77:.72))}"/>`;
      const [ex,ey]=pt(0,R*.55),[fx,fy]=pt(1,R*.55);
      s+=text(ex,ey,'E','middle','font-weight="bold"')+text(fx,fy,'F','middle','font-weight="bold"');
      // آیکون پمپ بنزین در ناحیه‌ی باز گیج
      s+=`<path fill="none" stroke="${o.fg}" stroke-width="1.6" stroke-linejoin="round" d="M${cx-7},${cy-R*.3}v-15h10v15M${cx-9},${cy-R*.3}h14M${cx-5},${cy-R*.3-11}h6M${cx+3},${cy-R*.3-9}h4v7h3v-10l-4,-4"/>`;
      const [nx,ny]=pt(k,R*.78);
      const label=labels[i]||names[0]||'سوخت';
      s+=`<path stroke="${o.fg}" stroke-width="${Math.max(2,o.line)}" stroke-linecap="round" d="M${cx},${cy}L${nx},${ny}"><title>${esc(label)}: ${num(v)}</title></path><circle cx="${cx}" cy="${cy}" r="${R*.09}" fill="${o.fg}"/>`;
      s+=text(cx,cy+R*.68,label);
      if(o.values)s+=text(cx,cy+R*.68+f*1.35,num(v)+' ('+num(Math.round(k*100))+'٪)','middle','font-weight="bold"');
    });
  } else if(round){
    const vals=series[0].map(v=>Math.max(0,v)),sum=vals.reduce((a,b)=>a+b,0)||1;
    const cx=W/2,cy=(top+bottom)/2,R=Math.max(20,Math.min(W,bottom-top)/2-8),r=o.type=='donut'?R*Math.min(90,o.hole)/100:0;
    const pt=(a,rad)=>`${cx+rad*Math.sin(a)},${cy-rad*Math.cos(a)}`;
    let a=0;
    vals.forEach((v,i)=>{if(!v)return;const b=a+Math.min(v/sum*Math.PI*2,Math.PI*1.9999),big=b-a>Math.PI?1:0;
      s+=`<path class="arya-chart-point" data-chart-index="${i}" fill="${color(i)}" stroke="${o.bg}" d="M${pt(a,R)}A${R},${R} 0 ${big} 1 ${pt(b,R)}L${pt(b,r)}${r?`A${r},${r} 0 ${big} 0 ${pt(a,r)}`:''}Z"><title>${esc(labels[i])}: ${num(v)}</title></path>`;
      if(o.values){const [x,y]=pt((a+b)/2,(R+(r||R*.3))/2).split(',');s+=text(x,y,num(v/sum*100)+'٪','middle','style="fill:#fff"')}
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
      series.forEach((v,j)=>{s+=`<polygon fill="${color(j)}" fill-opacity="${o.fill/100}" stroke="${color(j)}" stroke-width="${o.line}" points="${v.map((x,i)=>pt(i,ratio(x)))}"/>`;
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
          s+=`<rect class="arya-chart-point" data-chart-index="${i}" x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" rx="${Math.min(o.radius,w/2,h/2)}" fill="${color(j)}"><title>${esc(labels[i])} - ${esc(names[j])}: ${num(v)}</title></rect>`;
          if(o.values)s+=text(x+w/2,flat||stacked?y+h/2+4:y-4,num(v));
        })});
      } else {
        series.forEach((vals,j)=>{
          const p=vals.map((v,i)=>[L+(order(i)+.5)*band,B-ratio(v)*(B-T)]);
          let d='M'+p[0];
          for(let i=1;i<p.length;i++){const m=(p[i-1][0]+p[i][0])/2;d+=o.smooth?`C${m},${p[i-1][1]} ${m},${p[i][1]} ${p[i]}`:'L'+p[i]}
          if(o.type=='area')s+=`<path fill="${color(j)}" fill-opacity="${o.fill/100}" d="${d}L${p[n-1][0]},${B-zero*(B-T)}L${p[0][0]},${B-zero*(B-T)}Z"/>`;
          if(o.type!='scatter')s+=`<path fill="none" stroke="${color(j)}" stroke-width="${o.line}" d="${d}"/>`;
          p.forEach(([x,y],i)=>{s+=`<circle class="arya-chart-point" data-chart-index="${i}" cx="${x}" cy="${y}" r="${Math.max(0,o.dot)}" fill="${color(j)}"><title>${esc(names[j])}: ${num(vals[i])}</title></circle>`;if(o.values)s+=text(x,y-8,num(vals[i]))});
        });
      }
      if(o.xTitle)s+=text((L+Rt)/2,B+f*3,o.xTitle);
      if(o.yTitle)s+=text(f,(T+B)/2,o.yTitle,'middle',`transform="rotate(-90 ${f} ${(T+B)/2})"`);
    }
  }
  target.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Segoe UI,Tahoma,sans-serif" font-size="${f}" fill="${esc(o.fg)}"><rect width="100%" height="100%" fill="${esc(o.bg)}"/>${s}</svg>`;
 const svg=target.querySelector('svg');
 const onSelect=options.onSelect||(inputData&&typeof inputData==='object'?inputData.onSelect:null);
 if(svg&&typeof onSelect==='function')svg.querySelectorAll('[data-chart-index]').forEach(node=>{node.style.cursor='pointer';node.addEventListener('click',()=>onSelect(Number(node.getAttribute('data-chart-index'))))});
 return svg;
}

const themedCharts=new Map();
const originalRender=renderChart;
function renderThemedChart(target,options={},inputData=''){
 if(target&&options?.themeAware)themedCharts.set(target,{options:{...options},inputData});
 return originalRender(target,options,inputData);
}
if(typeof MutationObserver!=='undefined'&&typeof document!=='undefined'){
 const themeObserver=new MutationObserver(records=>{
  if(!records.some(r=>r.attributeName==='data-theme'||r.attributeName==='data-skin'))return;
  for(const [target,entry] of themedCharts){
   if(!target?.isConnected){themedCharts.delete(target);continue}
   originalRender(target,entry.options,entry.inputData);
  }
 });
 themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-skin']});
}
window.AryaChartEngine={version:'1.1.0',defaults,render:renderThemedChart};
})();