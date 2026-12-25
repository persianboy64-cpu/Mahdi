/* وضعیت: ماژول مستقل ComboBox آریا؛ رفتار مرجع حفظ شده و تغییر بعدی نیازمند تأیید مالک پروژه است. */
(function(){"use strict";const modules=window.AryaControlModules=window.AryaControlModules||{};modules.combo=function(context){const {mark,dispatch,Core,createClearButton,attachMessage,latinDigits,normalizeControlText,scoreControlOption}=context;
function enhanceSelect(sel){
 if(sel.hasAttribute(mark))return;
 sel.setAttribute(mark,"combo");sel.tabIndex=-1;
 const host=document.createElement("span");host.className="arya-modern-combo";
 sel.parentNode.insertBefore(host,sel);host.appendChild(sel);
 const input=document.createElement("input");input.type="text";input.className="arya-combo-input";
 input.autocomplete="off";input.spellcheck=false;input.placeholder="برای جستجو حروف یا عدد تایپ کنید…";
 input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");input.setAttribute("aria-expanded","false");
 input.setAttribute("aria-label",sel.getAttribute("aria-label")||sel.getAttribute("name")||"جستجو و انتخاب");
 const entry=document.createElement("div");entry.className="arya-control-entry";
 const add=document.createElement("button");add.type="button";add.className="arya-control-action arya-control-add";add.textContent="+";add.title="افزودن";add.setAttribute("aria-label","افزودن مورد");add.setAttribute("data-arya-internal","true");
 const clear=createClearButton("خالی کردن");
 entry.append(add,input,clear);
 const popup=document.createElement("div");popup.className="arya-combo-popup";popup.setAttribute("role","listbox");
 host.append(entry,popup);const message=attachMessage(host);
 const managerKey=sel.dataset.aryaList||"";let managerRows=[],shown=[],active=-1,request=0;
 const managerButton=(label,title,cls,fn)=>{const b=document.createElement("button");b.type="button";b.className="arya-list-action "+cls;b.textContent=label;b.title=title;b.setAttribute("aria-label",title);b.setAttribute("data-arya-internal","true");b.addEventListener("mousedown",e=>e.preventDefault());b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();fn()});return b};
 const selectedText=()=>((sel.options[sel.selectedIndex]||{}).text||"").trim();
 const validate=()=>{const error=sel.required&&!sel.value?"انتخاب این مورد الزامی است":"";message.textContent=error;host.classList.toggle("arya-invalid",!!error);entry.classList.toggle("arya-invalid",!!error);input.setAttribute("aria-invalid",String(!!error));return !error};
 /* وضعیت: متن کامل گزینه انتخاب‌شده هنگام سرریز در راهنمای شناور نمایش داده می‌شود؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const measureCanvas=document.createElement("canvas"),measureContext=measureCanvas.getContext("2d");
 const syncTitle=()=>{const label=selectedText();if(!label){input.removeAttribute("title");return}if(!measureContext){input.title=label;return}measureContext.font=getComputedStyle(input).font;input.title=measureContext.measureText(label).width>Math.max(0,input.clientWidth-16)?label:""};
 const sync=()=>{if(document.activeElement!==input&&!host.classList.contains("open"))input.value=selectedText();syncTitle();input.disabled=sel.disabled;add.hidden=!managerKey||!window.AryaModernControls?.listProvider?.canManage?.();add.disabled=sel.disabled||!input.value.trim();clear.hidden=!input.value&&!sel.value;clear.disabled=sel.disabled;entry.classList.toggle("has-value",!!input.value);input.setAttribute("aria-required",String(sel.required));input.setAttribute("aria-disabled",String(sel.disabled));if(input.getAttribute("aria-invalid")==="true")validate();};
 const close=()=>{host.classList.remove("open");input.setAttribute("aria-expanded","false");active=-1;};
 const choose=index=>{const item=shown[index];if(!item)return;sel.selectedIndex=item.index;dispatch(sel,"input");dispatch(sel,"change");input.value=selectedText();close();input.focus();};
 const render=()=>{
  const query=input.value,options=Array.from(sel.options).map((o,index)=>({o,index,label:o.textContent.trim(),managed:managerRows.find(x=>String(x.value)===String(o.value))})).filter(x=>(managerKey||!x.o.disabled)&&x.label);
  shown=(query?options.map(x=>({...x,rank:scoreControlOption(x.label,query)})).filter(x=>x.rank>=0).sort((a,b)=>a.rank-b.rank||a.index-b.index):options).slice(0,100);
  popup.replaceChildren();active=-1;
  if(!shown.length){const empty=document.createElement("div");empty.className="arya-combo-empty";empty.textContent="موردی پیدا نشد";popup.appendChild(empty);return;}
  shown.forEach((item,index)=>{
   const row=document.createElement("div");row.className="arya-combo-row";
   const button=document.createElement("button");button.type="button";button.className="arya-combo-option";button.textContent=item.label;button.setAttribute("role","option");button.setAttribute("aria-selected",String(item.o.selected));
   button.addEventListener("mousedown",event=>event.preventDefault());button.addEventListener("click",()=>choose(index));
   button.addEventListener("keydown",event=>{if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();const next=Math.max(0,Math.min(shown.length-1,index+(event.key==="ArrowDown"?1:-1)));popup.querySelectorAll(".arya-combo-option")[next]?.focus()}else if(event.key==="Escape"){event.preventDefault();close();sync();input.focus()}});
   row.appendChild(button);
   const itemData=item.managed;
   if(managerKey&&itemData&&window.AryaModernControls?.listProvider?.canManage?.()){
    if(itemData.canEdit)row.appendChild(managerButton("✎","ویرایش","arya-list-edit",()=>Promise.resolve(window.AryaModernControls.listProvider.edit(managerKey,itemData)).then(refreshManager).catch(window.AryaModernControls.listProvider.error||(()=>{}))));
    if(itemData.canDelete)row.appendChild(managerButton("×","حذف","arya-list-delete",()=>Promise.resolve(window.AryaModernControls.listProvider.remove(managerKey,itemData)).then(refreshManager).catch(window.AryaModernControls.listProvider.error||(()=>{}))));
    if(itemData.canRestore)row.appendChild(managerButton("↶","فعال‌سازی","arya-list-restore",()=>Promise.resolve(window.AryaModernControls.listProvider.restore(managerKey,itemData)).then(refreshManager).catch(window.AryaModernControls.listProvider.error||(()=>{}))));
   }
   popup.appendChild(row);
  });
 };
 const refreshManager=async()=>{
  if(!managerKey||!window.AryaModernControls?.listProvider)return;
  const version=++request;
  const rows=await window.AryaModernControls.listProvider.load(managerKey);
  if(version!==request)return;
  managerRows=rows||[];
  const current=sel.value,placeholder=sel.querySelector("option[value='']")?.textContent||"انتخاب کنید";
  sel.innerHTML='<option value="">'+placeholder.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</option>';
  managerRows.forEach(x=>{const o=document.createElement("option");o.value=String(x.value);o.textContent=x.label;o.disabled=x.disabled===true;sel.appendChild(o)});
  if([...sel.options].some(o=>o.value===current))sel.value=current;
  render();sync();
 };
 const open=async(preserveQuery=false)=>{if(sel.disabled)return;host.classList.add("open");input.setAttribute("aria-expanded","true");if(!preserveQuery)input.value="";if(managerKey&&window.AryaModernControls?.listProvider)await refreshManager();else render();sync();};
 /* وضعیت: افزودن در ModernCombo پس از ثبت، فهرست را باز نگه می‌دارد و جستجوی هم‌زمان کاربر را حفظ می‌کند؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
 const addItem=async()=>{
  const name=input.value.trim();if(!managerKey||!name||!window.AryaModernControls?.listProvider?.canManage?.())return;
  add.disabled=true;
  try{
   await window.AryaModernControls.listProvider.add(managerKey,name);
   await refreshManager();
   const found=managerRows.find(x=>normalizeControlText(x.label)===normalizeControlText(name));
   if(found){
    sel.value=String(found.value);dispatch(sel,"input");dispatch(sel,"change");
    if(normalizeControlText(input.value)===normalizeControlText(name))input.value=selectedText();
   }else if(normalizeControlText(input.value)===normalizeControlText(name))input.value="";
   host.classList.add("open");input.setAttribute("aria-expanded","true");render();input.focus();
  }catch(e){window.AryaModernControls.listProvider.error?.(e)}
  finally{sync()}
 };
 add.addEventListener("mousedown",e=>e.preventDefault());add.addEventListener("click",addItem);
 clear.addEventListener("mousedown",e=>e.preventDefault());clear.addEventListener("click",()=>{sel.value="";dispatch(sel,"input");dispatch(sel,"change");input.value="";sync();open(true);input.focus()});
 input.addEventListener("focus",()=>open());
 input.addEventListener("blur",()=>{setTimeout(()=>{if(!host.contains(document.activeElement)){close();sync()}},0)});
 input.addEventListener("click",()=>{if(!host.classList.contains("open"))open()});
 input.addEventListener("input",()=>{sync();if(!host.classList.contains("open")){open(true);return}render()});
 input.addEventListener("keydown",event=>{
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();if(!host.classList.contains("open"))open();if(!shown.length)return;active=(active+(event.key==="ArrowDown"?1:-1)+shown.length)%shown.length;popup.querySelectorAll(".arya-combo-option").forEach((b,i)=>{b.classList.toggle("active",i===active);if(i===active)b.focus()})}
  else if(event.key==="Enter"&&host.classList.contains("open")){event.preventDefault();if(active<0&&shown.length===1)active=0;if(active>=0)choose(active)}
  else if(event.key==="Escape"){close();input.value=selectedText();sync()}
  else if(event.key==="Tab")close();
 });
 sel.addEventListener("change",()=>{sync();if(host.classList.contains("open"))render()});sel.addEventListener("change",()=>validate());sel.addEventListener("input",sync);
 sel.addEventListener("focus",()=>input.focus());sel.addEventListener("invalid",()=>{validate();input.focus()});
 sel.addEventListener("keydown",event=>{if(event.key==="Escape")close();if(event.key==="ArrowDown"&&!host.classList.contains("open")){event.preventDefault();open()}});
 document.addEventListener("pointerdown",event=>{if(!host.contains(event.target)){close();sync()}});
 const observer=new MutationObserver(()=>{sync();if(host.classList.contains("open")&&!managerKey)render()});observer.observe(sel,{childList:true,subtree:true,attributes:true,characterData:true});
 sel.form?.addEventListener("reset",()=>setTimeout(()=>{sync();if(host.classList.contains("open"))render()},0));
 sync();
}
return enhanceSelect;
};})();
