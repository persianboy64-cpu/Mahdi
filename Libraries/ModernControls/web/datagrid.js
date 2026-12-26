/* کنترل دیتاست آریا — AryaControls.datagrid.init(el,{columns,rows,provider}) */
(()=>{"use strict";
const lib=window.AryaControls=window.AryaControls||{};
const latin=v=>String(v??"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/ي/g,"ی").replace(/ك/g,"ک").trim();
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const btn=(cls,text,title,fn)=>{const b=h("button",cls,text);b.type="button";b.title=title;b.setAttribute("aria-label",title);b.addEventListener("click",fn);return b};
const MONTHS=["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"],SEASONS=["بهار","تابستان","پاییز","زمستان"];
const persian=new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:"UTC"});
const pad=n=>String(n).padStart(2,"0");
const keyOf=v=>{const m=latin(v).match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);return m?m[1]+"/"+pad(m[2])+"/"+pad(m[3]):""};
function presets(){
 const now=new Date(),base=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()),day=86400000;
 const at=n=>{const p=Object.fromEntries(persian.formatToParts(new Date(base+n*day)).map(x=>[x.type,x.value]));return p.year+"/"+p.month+"/"+p.day};
 const today=at(0),year=+today.slice(0,4),month=+today.slice(5,7),sat=-((new Date(base).getUTCDay()+1)%7);
 const span=(a,b)=>k=>k>=at(a)&&k<=at(b),monthAt=o=>{const i=year*12+month-1+o,prefix=Math.floor(i/12)+"/"+pad(i%12+1);return k=>k.startsWith(prefix)};
 const season=q=>k=>+k.slice(0,4)===year&&Math.ceil(+k.slice(5,7)/3)===q;
 return[["روز",[["روز قبل",span(-1,-1)],["امروز",span(0,0)],["روز بعد",span(1,1)]]],
  ["هفته",[["هفته قبل",span(sat-7,sat-1)],["هفته جاری",span(sat,sat+6)],["هفته بعد",span(sat+7,sat+13)]]],
  ["ماه",[["ماه قبل",monthAt(-1)],["ماه جاری",monthAt(0)],["ماه بعد",monthAt(1)]]],
  ["فصل",SEASONS.map((n,i)=>[n+" "+year.toLocaleString("fa-IR",{useGrouping:false}),season(i+1)])],
  ["بازه",[["۷ روز اخیر",span(-6,0)],["۳۰ روز اخیر",span(-29,0)],["۹۰ روز اخیر",span(-89,0)]]],
  ["سال",[["سال قبل",k=>+k.slice(0,4)===year-1],["از اول سال تا امروز",k=>+k.slice(0,4)===year&&k<=today],["سال جاری",k=>+k.slice(0,4)===year]]]];
}
function init(el,{columns,rows=[],provider={}}){
 let data=rows.map(r=>({...r})),sorts=[],editing=null,draft=null,menu=null,home=null;const filters={};
 const root=h("div","arya-grid"),bar=h("div","arya-grid-bar"),wrap=h("div","arya-grid-wrap"),foot=h("div","arya-grid-foot"),msg=h("span","arya-grid-msg");
 const full=btn("arya-grid-btn","⛶","تمام‌صفحه",()=>toggle());
 bar.append(btn("arya-grid-btn primary","+ مورد جدید","مورد جدید",()=>start(null)),btn("arya-grid-btn","حذف فیلترها","حذف فیلترها",()=>{for(const k in filters)delete filters[k];sorts=[];render()}),msg,full);
 root.append(bar,wrap,foot);el.append(root);
 const shown=v=>v==null?"":typeof v==="number"?v.toLocaleString("fa-IR"):String(v);
 const test=(f,v)=>f instanceof Set?f.has(String(v??"")):f.test(keyOf(v));
 function view(except){
  let out=data.filter(r=>columns.every(c=>c.key===except||!filters[c.key]||test(filters[c.key],r[c.key])));
  if(sorts.length)out.sort((a,b)=>{for(const{key,dir}of sorts){const x=a[key]??"",y=b[key]??"",d=typeof x==="number"&&typeof y==="number"?x-y:String(x).localeCompare(String(y),"fa",{numeric:true});if(d)return 0||d*dir}return 0});
  return out}
 function closeMenu(){menu?.remove();menu=null}
 function openMenu(col,anchor){
  closeMenu();menu=h("div","arya-grid-menu");
  const values=[...new Set(view(col.key).map(r=>String(r[col.key]??"")))].sort((a,b)=>a.localeCompare(b,"fa",{numeric:true}));
  const current=filters[col.key],picked=new Set(current instanceof Set?current:current?values.filter(v=>test(current,v)):values),search=h("input"),list=h("div","arya-grid-values"),all=h("input");
  search.type="search";search.placeholder="جستجو";all.type="checkbox";
  const match=()=>values.filter(v=>{const q=latin(search.value),m=col.type==="date"&&latin(v).match(/^\d{4}\/(\d\d)/);return latin(v).includes(q)||!!(m&&["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"][m[1]-1]?.includes(q))});
  const opened=new Set(),fa=n=>Number(n).toLocaleString("fa-IR",{useGrouping:false});
  const check=(set,text)=>{const l=h("label"),c=h("input");c.type="checkbox";c.checked=set.every(v=>picked.has(v));c.indeterminate=!c.checked&&set.some(v=>picked.has(v));c.addEventListener("change",()=>{set.forEach(v=>c.checked?picked.add(v):picked.delete(v));draw()});l.append(c,h("span",null,text));return l};
  const label=v=>v===""?"(خالی)":col.type==="number"?shown(Number(v)):v;
  const node=(id,set,text,level,children)=>{const row=h("div","arya-grid-node level"+level),open=opened.has(id)||!!search.value;
   row.append(btn("arya-grid-more",open?"−":"+",(open?"بستن ":"باز کردن ")+text,e=>{e.stopPropagation();opened.has(id)?opened.delete(id):opened.add(id);draw()}),check(set,text));list.append(row);if(open)children()};
  const group=(set,by)=>{const m=new Map();for(const v of set){const k=by(keyOf(v));(m.get(k)||m.set(k,[]).get(k)).push(v)}return[...m].sort((a,b)=>a[0].localeCompare(b[0]))};
  const draw=()=>{list.textContent="";
   if(col.type==="date"){const found=match(),dated=found.filter(keyOf),none=found.filter(v=>!keyOf(v));
    for(const[y,inYear]of group(dated,k=>k.slice(0,4)))node(y,inYear,fa(y),0,()=>{
     for(const[m,inMonth]of group(inYear,k=>k.slice(5,7)))node(y+"/"+m,inMonth,MONTHS[m-1],1,()=>{
      for(const v of inMonth){const d=check([v],fa(+keyOf(v).slice(8)));d.className="arya-grid-node level2";list.append(d)}})});
    if(none.length)list.append(check(none,"(بدون تاریخ)"))}
   else for(const v of match())list.append(check([v],label(v)));
   mark();lib.refresh?.()};
  function ready(){
   const box=h("div","arya-grid-ready");
   const use=(name,fn)=>{filters[col.key]={test:fn,label:name};closeMenu();render()};
   for(const[title,items]of presets()){const g=h("div","arya-grid-chips");g.append(h("b",null,title));for(const[name,fn]of items)g.append(btn("arya-grid-btn"+(filters[col.key]?.label===name?" primary":""),name,name,()=>use(name,fn)));box.append(g)}
   const range=h("div","arya-grid-range"),from=dateField("از تاریخ",""),to=dateField("تا تاریخ","");
   range.append(h("b",null,"بازه دلخواه"),from.box,to.box,btn("arya-grid-btn primary","اعمال بازه","اعمال بازه",()=>{const a=keyOf(from.input.value),z=keyOf(to.input.value);if(!a&&!z){msg.textContent="تاریخ بازه را وارد کنید";return}use("بازه دلخواه",k=>!!k&&(!a||k>=a)&&(!z||k<=z))}));
   box.append(range);return box}
  const mark=()=>{all.checked=match().every(v=>picked.has(v))};
  all.addEventListener("change",()=>{match().forEach(v=>all.checked?picked.add(v):picked.delete(v));draw()});
  search.addEventListener("input",draw);
  const order=(dir)=>{const old=sorts.find(x=>x.key===col.key);if(old)old.dir=dir;else sorts.push({key:col.key,dir});closeMenu();render()};
  const rank=sorts.findIndex(x=>x.key===col.key);
  const allRow=h("label");allRow.append(all,h("span",null,"انتخاب همه"));
  const actions=h("div","arya-grid-actions");
  actions.append(btn("arya-grid-btn primary","تأیید","اعمال فیلتر",()=>{const chosen=search.value?match().filter(v=>picked.has(v)):[...picked];if(!search.value&&chosen.length===values.length)delete filters[col.key];else filters[col.key]=new Set(chosen);closeMenu();render()}),btn("arya-grid-btn","انصراف","انصراف",closeMenu),btn("arya-grid-btn","پاک کردن","پاک کردن فیلتر ستون",()=>{delete filters[col.key];closeMenu();render()}));
  menu.append(btn("arya-grid-item"+(sorts[rank]?.dir===1?" on":""),"↑ مرتب‌سازی صعودی","صعودی",()=>order(1)),btn("arya-grid-item"+(sorts[rank]?.dir===-1?" on":""),"↓ مرتب‌سازی نزولی","نزولی",()=>order(-1)));
  if(rank>=0)menu.append(btn("arya-grid-item","✕ حذف مرتب‌سازی این ستون","حذف مرتب‌سازی",()=>{sorts.splice(rank,1);closeMenu();render()}));
  if(col.type==="date"){const box=ready();box.hidden=true;const t=btn("arya-grid-item","فیلترهای آماده ◂","فیلترهای آماده",e=>{e.stopPropagation();box.hidden=!box.hidden;t.textContent="فیلترهای آماده "+(box.hidden?"◂":"▾")});menu.append(t,box)}
  menu.append(search,allRow,list,actions);
  root.append(menu);draw();lib.refresh?.();
  const a=anchor.getBoundingClientRect(),r=root.getBoundingClientRect(),w=menu.offsetWidth;
  menu.style.left=Math.max(4,Math.min(a.left-r.left,r.width-w-4))+"px";menu.style.top=(a.bottom-r.top+2)+"px";
 }
 let serial=0;
 function dateField(title,value){const id="ag"+Math.random().toString(36).slice(2)+(serial++),box=h("span","date-control"),input=h("input","date-display"),hidden=h("input");input.id=id;input.dataset.dateKey=id;input.value=value;input.placeholder=title;input.setAttribute("aria-label",title);hidden.type="hidden";hidden.dataset.dateValue=id;box.append(input,hidden);return{box,input}}
 function start(row){editing=row||"new";draft=row?{...row}:{};render();wrap.querySelector("tr.editing input,tr.editing select")?.focus();if(!row)wrap.scrollTop=0}
 function cancel(){editing=draft=null;msg.textContent="";render()}
 async function save(){
  for(const c of columns){let v=latin(draft[c.key]);if(c.required&&!v){msg.textContent=c.title+" الزامی است";return}
   if(c.type==="number"&&v){v=Number(v.replace(/[,٬]/g,""));if(!Number.isFinite(v)){msg.textContent=c.title+" باید عدد باشد";return}}draft[c.key]=v}
  try{
   if(editing==="new"){const saved=await provider.add?.({...draft});data.unshift({...draft,...saved})}
   else{const saved=await provider.update?.({...draft},editing);Object.assign(editing,draft,saved)}
   cancel()}catch(e){msg.textContent="ذخیره نشد: "+e.message}
 }
 async function remove(row,button){
  if(!button.dataset.sure){button.dataset.sure="1";button.textContent="حذف شود؟";setTimeout(()=>{delete button.dataset.sure;button.textContent="🗑"},3000);return}
  try{await provider.remove?.(row);data=data.filter(r=>r!==row);render()}catch(e){msg.textContent="حذف نشد: "+e.message}
 }
 function editor(c){
  if(c.type==="date"){const d=dateField(c.title,draft[c.key]??"");for(const t of["input","change","blur"])d.input.addEventListener(t,()=>{if(draft)draft[c.key]=d.input.value});d.input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();d.input.blur();if(draft){draft[c.key]=d.input.value;save()}}});return d.box}
  let f;if(c.options){f=h("select");for(const o of ["",...c.options]){const x=h("option",null,o||"انتخاب کنید");x.value=o;f.append(x)}}else{f=h("input");f.type="text";if(c.type==="number")f.inputMode="decimal"}
  f.value=draft[c.key]??"";f.setAttribute("aria-label",c.title);f.addEventListener("input",()=>{if(draft)draft[c.key]=f.value});f.addEventListener("change",()=>{if(draft)draft[c.key]=f.value});
  f.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();save()}if(e.key==="Escape"){e.stopPropagation();cancel()}});return f}
 function line(row,no){
  const tr=h("tr"),edit=row===editing||(row===null&&editing==="new");if(edit)tr.className="editing";
  tr.append(h("th",null,row?no.toLocaleString("fa-IR"):"*"));
  for(const c of columns){const td=h("td",c.type==="number"?"num":"");if(edit)td.append(editor(c));else{td.textContent=shown(row[c.key]);td.addEventListener("dblclick",()=>{start(row)})}tr.append(td)}
  const td=h("td","act");
  if(edit)td.append(btn("arya-grid-btn primary","✓","ذخیره",save),btn("arya-grid-btn","✕","انصراف",cancel));
  else{const d=btn("arya-grid-btn danger","🗑","حذف",()=>remove(row,d));td.append(btn("arya-grid-btn","✎","ویرایش",()=>start(row)),d)}
  tr.append(td);return tr}
 function render(){
  closeMenu();const table=h("table"),head=table.createTHead().insertRow(),body=table.createTBody(),list=view();
  head.append(h("th",null,"#"));
  for(const c of columns){const th=h("th"),i=sorts.findIndex(x=>x.key===c.key),on=filters[c.key]||i>=0,b=btn("arya-grid-head"+(on?" on":""),"","فیلتر و مرتب‌سازی "+c.title,()=>openMenu(c,th));
   const mark=(i>=0?(sorts[i].dir>0?"↑":"↓")+(sorts.length>1?(i+1).toLocaleString("fa-IR"):""):"")+(filters[c.key]?"⧩":"");b.append(h("span",null,c.title),h("i",null,mark||"▾"));th.append(b);head.append(th)}
  head.append(h("th",null,"عملیات"));
  if(editing==="new")body.append(line(null));
  list.forEach((r,i)=>body.append(line(r,i+1)));
  wrap.textContent="";wrap.append(table);lib.refresh?.();
  const sums=columns.filter(c=>c.sum).map(c=>"جمع "+c.title+": "+list.reduce((s,r)=>s+(Number(r[c.key])||0),0).toLocaleString("fa-IR"));
  foot.textContent=["نمایش "+list.length.toLocaleString("fa-IR")+" از "+data.length.toLocaleString("fa-IR"),...sums].join("  |  ")}
 function toggle(){
  closeMenu();
  if(!home){home=document.createComment("arya-grid");root.before(home);document.body.append(root);document.documentElement.style.overflow="hidden"}
  else{home.replaceWith(root);home=null;document.documentElement.style.overflow=""}
  root.classList.toggle("full",!!home);full.textContent=home?"🗗":"⛶";full.title=home?"بازگشت":"تمام‌صفحه"}
 const outside=e=>{if(menu&&!menu.contains(e.target)&&!e.target.closest(".arya-grid-head,.arya-grid-menu,[class*=popup],[class*=panel]"))closeMenu()};
 const keys=e=>{if(e.key!=="Escape")return;if(menu)closeMenu();else if(home)toggle()};
 document.addEventListener("pointerdown",outside);document.addEventListener("keydown",keys);
 render();
 return{getData:()=>data.map(r=>({...r})),setData(next){data=next.map(r=>({...r}));editing=draft=null;render()},toggleFullscreen:toggle,
  destroy(){if(home)toggle();document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",keys);root.remove()}};
}
lib.datagrid={init};
})();