/* وضعیت: تنظیمات انتخابی نمودار با Arya Select ساخته می‌شوند؛ سایر ورودی‌ها و منطق نمودار دست‌نخورده‌اند. تغییر بعدی این بخش نیازمند تأیید مالک پروژه است. */
'use strict';

const defaults={type:'bar',title:'گزارش کارکرد',xTitle:'',yTitle:'',width:640,height:400,font:13,
 c0:'#2563eb',c1:'#f59e0b',c2:'#10b981',c3:'#ef4444',c4:'#8b5cf6',c5:'#06b6d4',bg:'#ffffff',fg:'#344054',grid:'#e4e7ec',
 legend:'bottom',showGrid:true,values:false,persian:true,rtl:true,smooth:false,radius:4,gap:25,line:3,dot:4,fill:25,hole:55,low:25,mid:50,min:'',max:''};
const schema=[
 ['اصلی',[['type','نوع نمودار',{bar:'ستونی',stacked:'ستونی انباشته',hbar:'میله‌ای افقی',line:'خطی',area:'مساحتی',scatter:'نقطه‌ای',pie:'دایره‌ای',donut:'حلقه‌ای',radar:'راداری',gauge:'گیج بنزین'}],['title','عنوان'],['width','عرض'],['height','ارتفاع'],['font','اندازه‌ی قلم']]],
 ['رنگ‌ها',[['c0','سری ۱'],['c1','سری ۲'],['c2','سری ۳'],['c3','سری ۴'],['c4','سری ۵'],['c5','سری ۶'],['bg','زمینه'],['fg','متن'],['grid','خطوط راهنما']]],
 ['محورها و راهنما',[['xTitle','عنوان محور افقی'],['yTitle','عنوان محور عمودی'],['min','کمینه'],['max','بیشینه'],['showGrid','خطوط راهنما'],['legend','راهنمای رنگ',{bottom:'پایین',top:'بالا',none:'بدون'}],['values','نمایش مقدارها'],['persian','ارقام فارسی'],['rtl','چیدمان راست به چپ']]],
 ['ظاهر',[['radius','گردی ستون'],['gap','فاصله‌ی ستون‌ها ٪'],['line','ضخامت خط'],['dot','اندازه‌ی نقطه'],['smooth','خط منحنی'],['fill','پررنگی مساحت ٪'],['hole','سوراخ حلقه ٪'],['low','گیج: مرز قرمز ٪'],['mid','گیج: مرز زرد ٪']]]
];
let o={...defaults};
try{Object.assign(o,JSON.parse(localStorage.getItem('chart')||'{}'))}catch(e){}

function buildOptions(){
  opts.innerHTML='';
  schema.forEach(([group,fields],g)=>{
    const d=document.createElement('details');d.open=!g;d.innerHTML=`<summary>${group}</summary>`;
    for(const [k,text,choices] of fields){
      const l=document.createElement('label');l.textContent=text;
      const i=document.createElement(choices?'arya-select':'input');
      if(choices)for(const [v,t] of Object.entries(choices)){const option=document.createElement('option');option.value=v;option.textContent=t;i.append(option)}
      else i.type=typeof defaults[k]=='boolean'?'checkbox':typeof defaults[k]=='number'?'number':/^#/.test(defaults[k])?'color':'text';
      const checkbox=!choices&&i.type=='checkbox';
      if(checkbox)i.checked=o[k];else if(choices)i.setAttribute('value',String(o[k]??''));else i.value=o[k];
      i.oninput=()=>{o[k]=checkbox?i.checked:typeof defaults[k]=='number'?+i.value||0:i.value;draw()};
      l.append(i);d.append(l);
    }
    opts.append(d);
  });
}

const latin=s=>s.replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function parse(){
  const rows=data.value.trim().split('\n').map(r=>r.split(/[,\t،]/).map(c=>c.trim()));
  const names=rows[0].slice(1,7),body=rows.slice(1,101);
  return{names,labels:body.map(r=>r[0]||''),series:names.map((_,s)=>body.map(r=>Number(latin(r[s+1]||''))||0))};
}
const num=v=>(+v.toFixed(2)).toLocaleString(o.persian?'fa-IR':'en-US');
const color=i=>o['c'+i%6];
const text=(x,y,s,anchor='middle',extra='')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" ${extra}>${esc(s)}</text>`;

function draw(){window.AryaChartEngine?.render(view,o,data.value);}

function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;a.click()}
const svgText=()=>new XMLSerializer().serializeToString(view.querySelector('svg'));
svg.onclick=()=>view.querySelector('svg')&&download(URL.createObjectURL(new Blob([svgText()],{type:'image/svg+xml'})),'chart.svg');
png.onclick=()=>{if(!view.querySelector('svg'))return;const img=new Image();
  img.onload=()=>{const c=document.createElement('canvas');c.width=img.width*2;c.height=img.height*2;c.getContext('2d').drawImage(img,0,0,c.width,c.height);download(c.toDataURL('image/png'),'chart.png')};
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgText())};
save.onclick=()=>{try{localStorage.setItem('chart',JSON.stringify(o));save.textContent='ذخیره شد'}catch(e){save.textContent='ذخیره نشد'}};
reset.onclick=()=>{o={...defaults};buildOptions();draw()};
data.oninput=draw;

// وضعیت: اتصال دیتابیس آزمایشی WPF حذف شده است؛ چارت‌ساز به SQL Server یا دیتابیس دوم وابسته نیست.
try{const reportData=localStorage.getItem('arya-chart-data');if(reportData){data.value=reportData;localStorage.removeItem('arya-chart-data')}}catch(error){}
buildOptions();draw();

