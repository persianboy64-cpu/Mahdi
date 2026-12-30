/* وضعیت مرحله B: ورود سریع تاریخ با ترتیب ماه/روز و سال دو رقمی؛ تک‌عدد همچنان روز ماه جاری است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
/* وضعیت مرحله A: Popup تقویم در محدوده استایل مستقل نگه داشته شده، آیکون برداری است و اعتبارسنجی اجباری پس از تعامل/ارسال فرم نمایش داده می‌شود. تغییر این ماژول فقط با تأیید مالک پروژه مجاز است. */
/* وضعیت: موتور سه‌تقویمی و کنترل تاریخ مستقل آریا؛ تمام تبدیل‌ها، اعتبارسنجی، popup، پیمایش، رویدادها و دسترس‌پذیری در همین ماژول قرار دارند. تنظیم تقویم برنامه از طریق callback عمومی تزریق می‌شود. تغییر این قرارداد نیازمند تأیید مالک پروژه است. */
const calendarName=(type=window.AryaCalendarSettings?.())=>type==='gregorian'?'gregory':type==='hijri'?'islamic-umalqura':'persian';
const dateLocale=()=>'fa-IR-u-nu-arabext';
const pickerIcon=kind=>{
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 24 24");
 svg.setAttribute("width","18");
 svg.setAttribute("height","18");
 svg.setAttribute("fill","none");
 svg.setAttribute("stroke","currentColor");
 svg.setAttribute("stroke-width","1.8");
 svg.setAttribute("stroke-linecap","round");
 svg.setAttribute("stroke-linejoin","round");
 svg.setAttribute("aria-hidden","true");
 svg.setAttribute("focusable","false");
 const path=document.createElementNS("http://www.w3.org/2000/svg","path");
 path.setAttribute("d",kind==="calendar"?"M7 3v3m10-3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v12H4V7a2 2 0 0 1 2-2Z":"M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z");
 svg.append(path);
 return svg;
};
/*
 * Derived from Kashi's Persian date conversion (Borkowski / jalaali-js).
 * Copyright (c) 2026 Kashi contributors
 *
 * MIT License
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
/* وضعیت: تبدیل شمسی با الگوریتم Borkowski/jalaali-js هم‌روش با Kashi انجام می‌شود؛ کد در لایه آریا نگهداری می‌شود و third_party فقط خواندنی است. */
const JALALI_BREAKS=[-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
const jalaliDiv=(a,b)=>~~(a/b);
const jalaliMod=(a,b)=>a-~~(a/b)*b;
function jalaliCal(year){
 const gy=year+621;
 let leapJ=-14,jp=JALALI_BREAKS[0],jump=0;
 if(year<jp||year>=JALALI_BREAKS[JALALI_BREAKS.length-1])throw new RangeError('Jalali year is outside the supported range.');
 for(let i=1;i<JALALI_BREAKS.length;i++){
  const jm=JALALI_BREAKS[i];jump=jm-jp;
  if(year<jm)break;
  leapJ+=jalaliDiv(jump,33)*8+jalaliDiv(jalaliMod(jump,33),4);
  jp=jm;
 }
 let n=year-jp;
 leapJ+=jalaliDiv(n,33)*8+jalaliDiv(jalaliMod(n,33)+3,4);
 if(jalaliMod(jump,33)===4&&jump-n===4)leapJ++;
 const leapG=jalaliDiv(gy,4)-jalaliDiv((jalaliDiv(gy,100)+1)*3,4)-150;
 const march=20+leapJ-leapG;
 if(jump-n<6)n=n-jump+jalaliDiv(jump+4,33)*33;
 let leap=jalaliMod(jalaliMod(n+1,33)-1,4);
 if(leap===-1)leap=4;
 return {leap,gy,march};
}
function jalaliG2d(gy,gm,gd){
 let day=jalaliDiv((gy+jalaliDiv(gm-8,6)+100100)*1461,4)+jalaliDiv(153*jalaliMod(gm+9,12)+2,5)+gd-34840408;
 day=day-jalaliDiv(jalaliDiv(gy+100100+jalaliDiv(gm-8,6),100)*3,4)+752;
 return day;
}
function jalaliD2g(jdn){
 let j=4*jdn+139361631;
 j=j+jalaliDiv(jalaliDiv(4*jdn+183187720,146097)*3,4)*4-3908;
 const i=jalaliDiv(jalaliMod(j,1461),4)*5+308;
 const gd=jalaliDiv(jalaliMod(i,153),5)+1;
 const gm=jalaliMod(jalaliDiv(i,153),12)+1;
 const gy=jalaliDiv(j,1461)-100100+jalaliDiv(8-gm,6);
 return {gy,gm,gd};
}
function jalaliJ2d(jy,jm,jd){
 const rule=jalaliCal(jy);
 return jalaliG2d(rule.gy,3,rule.march)+(jm-1)*31-jalaliDiv(jm,7)*(jm-7)+jd-1;
}
function jalaliD2j(jdn){
 const {gy}=jalaliD2g(jdn);
 let jy=gy-621;
 const rule=jalaliCal(jy);
 let k=jdn-jalaliG2d(gy,3,rule.march);
 if(k>=0){
  if(k<=185)return {year:jy,month:1+jalaliDiv(k,31),day:jalaliMod(k,31)+1};
  k-=186;
 }else{
  jy--;
  k+=179;
  if(rule.leap===1)k++;
 }
 return {year:jy,month:7+jalaliDiv(k,30),day:jalaliMod(k,30)+1};
}
function jalaliMonthLength(year,month){
 if(month<=6)return 31;
 if(month<=11)return 30;
 return jalaliCal(year).leap===0?30:29;
}
function isValidJalaliDate(year,month,day){
 if(![year,month,day].every(Number.isInteger)||year< -61||year>=3178||month<1||month>12||day<1)return false;
 try{return day<=jalaliMonthLength(year,month)}catch{return false}
}
const calendarFormatters=new Map();
const calendarFormatter=(calendar=calendarName())=>{if(!calendarFormatters.has(calendar))calendarFormatters.set(calendar,new Intl.DateTimeFormat('en-US-u-ca-'+calendar+'-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'}));return calendarFormatters.get(calendar)};
const getCalendarParts=(date,calendar=calendarName())=>{
 if(calendar==='persian')return jalaliD2j(jalaliG2d(date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate()));
 const parts=calendarFormatter(calendar).formatToParts(date);
 return {year:Number(parts.find(part=>part.type==='year')?.value),month:Number(parts.find(part=>part.type==='month')?.value),day:Number(parts.find(part=>part.type==='day')?.value)};
};
const createUtcDate=(year,month,day)=>{
 const date=new Date(0);
 date.setUTCHours(0,0,0,0);
 date.setUTCFullYear(year,month,day);
 return date;
};
const toIsoDate=date=>date.getUTCFullYear()+'-'+String(date.getUTCMonth()+1).padStart(2,'0')+'-'+String(date.getUTCDate()).padStart(2,'0');
const fromIsoDate=value=>{
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||''));
 if(!match)return null;
 const date=createUtcDate(Number(match[1]),Number(match[2])-1,Number(match[3]));
 return date.getUTCFullYear()===Number(match[1])&&date.getUTCMonth()===Number(match[2])-1&&date.getUTCDate()===Number(match[3])?date:null;
};
const localTodayIso=()=>{
 const date=new Date();
 return toIsoDate(createUtcDate(date.getFullYear(),date.getMonth(),date.getDate()));
};
function calendarDateToIso(year,month,day,calendar=calendarName()){
 if(![year,month,day].every(Number.isInteger)||year<1||month<1||month>12||day<1||day>31)return null;
 if(calendar==='persian'){
  if(!isValidJalaliDate(year,month,day))return null;
  const {gy,gm,gd}=jalaliD2g(jalaliJ2d(year,month,day));
  return toIsoDate(createUtcDate(gy,gm-1,gd));
 }
 if(calendar==='gregory'){
  const direct=createUtcDate(year,month-1,day);
  return direct.getUTCFullYear()===year&&direct.getUTCMonth()===month-1&&direct.getUTCDate()===day?toIsoDate(direct):null;
 }
 const gregorianYear=calendar==='islamic-umalqura'?Math.floor(year*.970224+621.5774):year+621;
 const guess=createUtcDate(gregorianYear,month-1,Math.min(day,28));
 for(let offset=-370;offset<=370;offset++){
  const date=new Date(guess.getTime()+offset*86400000),parts=getCalendarParts(date,calendar);
  if(parts.year===year&&parts.month===month&&parts.day===day)return toIsoDate(date);
 }
 return null;
}
function monthBounds(anchor,calendar=calendarName()){
 if(!anchor)return {first:null,last:null};
 const target=getCalendarParts(anchor,calendar);
 let first=null,last=null;
 for(let offset=-35;offset<=35;offset++){
  const date=new Date(anchor.getTime()+offset*86400000),parts=getCalendarParts(date,calendar);
  if(parts.year===target.year&&parts.month===target.month){if(!first)first=date;last=date}
 }
 return {first,last};
}
function calendarMonthStart(year,month,calendar=calendarName()){
 const iso=calendarDateToIso(year,month,1,calendar);
 return iso?fromIsoDate(iso):null;
}
function calendarMonthLength(year,month,calendar=calendarName()){
 if(calendar==='persian')return isValidJalaliDate(year,month,1)?jalaliMonthLength(year,month):0;
 const bounds=monthBounds(calendarMonthStart(year,month,calendar),calendar);
 return bounds.first&&bounds.last?Math.round((bounds.last-bounds.first)/86400000)+1:0;
}
function addCalendarMonths(date,delta,calendar=calendarName()){
 const parts=getCalendarParts(date,calendar),index=parts.year*12+parts.month-1+delta;
 const year=Math.floor(index/12),month=((index%12)+12)%12+1;
 const day=Math.min(parts.day,calendarMonthLength(year,month,calendar));
 const iso=calendarDateToIso(year,month,day,calendar);
 return iso?fromIsoDate(iso):calendarMonthStart(year,month,calendar);
}
function formatConfiguredCalendarDate(iso,calendar=calendarName()){
 const date=fromIsoDate(iso);
 if(!date)return '';
 const parts=getCalendarParts(date,calendar);
 return [String(parts.year).padStart(4,'0'),String(parts.month).padStart(2,'0'),String(parts.day).padStart(2,'0')].join('/');
}
/* وضعیت: نام قدیمی برای سازگاری عملیات ویرایش پیمانکار حفظ شده و خروجی آن بر اساس تقویم انتخابی تنظیمات است. */
function parseConfiguredCalendarDate(value,calendar=calendarName()){
 const raw=String(value??'').replace(/[۰-۹٠-٩]/g,char=>{
  const code=char.charCodeAt(0);
  return String(code>=0x660&&code<=0x669?code-0x660:code-0x6f0);
 }).replace(/[\s\u200e\u200f]/g,'');
 if(!raw)return null;
 let year,month,day;
 if(/^\d{8}$/.test(raw)){year=Number(raw.slice(0,4));month=Number(raw.slice(4,6));day=Number(raw.slice(6,8))}
 else{
  const parts=raw.split(/[\\/.-]/);
  if(parts.length<1||parts.length>3||parts.some(part=>!/^\d{1,4}$/.test(part)))return null;
  const current=getCalendarParts(fromIsoDate(localTodayIso()),calendar);
  if(parts.length===1){year=current.year;month=current.month;day=Number(parts[0])}
  else if(parts.length===2){year=current.year;month=Number(parts[0]);day=Number(parts[1])}
  else if(parts[0].length===4){year=Number(parts[0]);month=Number(parts[1]);day=Number(parts[2])}
  else{
   month=Number(parts[0]);day=Number(parts[1]);
   const shortYear=Number(parts[2]);
   year=parts[2].length===2?(calendar==='gregory'?2000:1400)+shortYear:shortYear;
  }
 }
 const iso=calendarDateToIso(year,month,day,calendar);
 if(!iso)return null;
 const actual=getCalendarParts(fromIsoDate(iso),calendar);
 return actual.year===year&&actual.month===month&&actual.day===day?iso:null;
}
function calendarMonthLabel(year,month,calendar=calendarName()){
 const iso=calendarDateToIso(year,month,1,calendar),date=fromIsoDate(iso);
 return date?new Intl.DateTimeFormat(dateLocale(),{calendar,month:'long',timeZone:'UTC'}).format(date):String(month);
}
window.AryaDateAdapter={
 parse:parseConfiguredCalendarDate,
 calendars:Object.freeze({jalali:"persian",gregorian:"gregory",hijri:"islamic-umalqura"}),
 format:formatConfiguredCalendarDate,
 toISO:calendarDateToIso,
 parts(iso,calendar=calendarName()){const date=fromIsoDate(iso);return date?getCalendarParts(date,calendar):null},
 monthLength:calendarMonthLength,
 addMonths(iso,delta,calendar=calendarName()){
  const date=fromIsoDate(iso),next=date?addCalendarMonths(date,delta,calendar):null;
  return next?toIsoDate(next):null;
 },
 currentCalendar:()=>calendarName(),
 today:localTodayIso,
 fromISODate:fromIsoDate,
 toIsoDate,
 monthBounds,
 monthStart:calendarMonthStart,
 monthLabel:calendarMonthLabel,
 commit:input=>input?.closest("arya-calendar-picker")?.commit()??false,
 step:(input,delta)=>input?.closest("arya-calendar-picker")?.step(delta)??null
};

class AryaCalendarPicker extends HTMLElement {
  static get observedAttributes() {
    return ["disabled", "required", "readonly", "name", "value", "placeholder", "min", "max", "display-id", "hidden-id", "data-date-key", "data-date-required", "aria-label", "inputmode"];
  }

  static get popup() {
    let popup = document.getElementById("datePickerPopup");
    if (!popup) {
      popup = document.createElement("div");
      popup.id = "datePickerPopup";
      popup.className = "date-picker-popup hidden";
    }
    popup.classList.add("arya-kashi-scope");
    popup.setAttribute("role", "dialog");
    popup.setAttribute("data-arya-internal", "true");
    const dialogLabel = document.documentElement.dataset.calendarDialogLabel;
    if (dialogLabel) popup.setAttribute("aria-label", dialogLabel);
    return popup;
  }

  static installGlobalListeners() {
    if (this._globalListenersInstalled) return;
    this._globalListenersInstalled = true;
    window.addEventListener("resize", () => this._active?.render());
    this.popup.addEventListener("keydown", event => {
      const active = this._active;
      if (!active) return;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      const choice = this.popup.querySelector("[data-date-month]:focus,[data-date-year]:focus");
      if (choice) {
        const choices = [...this.popup.querySelectorAll("[data-date-month],[data-date-year]")];
        const index = choices.indexOf(choice);
        const columns = this.popup.querySelector("[data-mode='month']") ? 3 : 4;
        const step = event.key === "ArrowUp" ? -columns : event.key === "ArrowDown" ? columns :
          event.key === "ArrowLeft" ? (getComputedStyle(this.popup).direction === "rtl" ? 1 : -1) :
          (getComputedStyle(this.popup).direction === "rtl" ? -1 : 1);
        choices[Math.max(0, Math.min(choices.length - 1, index + step))]?.focus();
        return;
      }
      const current = this.popup.querySelector("[data-date-iso]:focus");
      if (!current) return;
      event.preventDefault();
      const delta = event.key === "ArrowUp" ? -7 : event.key === "ArrowDown" ? 7 : event.key === "ArrowLeft" ? -1 : 1;
      const date = active.adapter.fromISODate(current.dataset.dateIso);
      if (!date) return;
      date.setUTCDate(date.getUTCDate() + delta);
      const next = active.adapter.toIsoDate(date);
      const target = this.popup.querySelector('[data-date-iso="' + next + '"]');
      if (target && !target.disabled) target.focus();
      else {
        active._activeDateFocus = next;
        active._activeDateMonth = date;
        active.render();
      }
    });
  }

  constructor() {
    super();
    this._input = null;
    this._hidden = null;
    this._button = null;
    this._textboxApi = null;
    this._pickerSession = null;
    this._activeDateMonth = null;
    this._activeDateFocus = null;
    this._selectionMode = null;
    this._form = null;
    this._resetHandler = null;
  }

  get messages() {
    const labels = document.documentElement.dataset;
    return {
      input: labels.calendarInputLabel || "",
      open: labels.calendarOpenLabel || "",
      dialog: labels.calendarDialogLabel || "",
      previous: labels.calendarPreviousLabel || "",
      next: labels.calendarNextLabel || "",
      month: labels.calendarMonthLabel || "",
      year: labels.calendarYearLabel || "",
      today: labels.calendarTodayLabel || "",
      clear: labels.calendarClearLabel || "",
      invalid: labels.calendarInvalidMessage || ""
    };
  }

  connectedCallback() {
    if (this._input && this._hidden) return;
    this.classList.add("date-control");
    const input = document.createElement("input");
    input.type = "text";
    input.className = "date-display";
    input.inputMode = this.getAttribute("inputmode") || "numeric";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("aria-haspopup", "dialog");
    input.setAttribute("aria-controls", "datePickerPopup");
    input.setAttribute("aria-expanded", "false");

    const key = this.getAttribute("data-date-key") || "";
    if (key) input.dataset.dateKey = key;
    const displayId = this.getAttribute("display-id");
    if (displayId) input.id = displayId;
    const placeholder = this.getAttribute("placeholder") || this.messages.input;
    if (placeholder) input.placeholder = placeholder;
    const ariaLabel = this.getAttribute("aria-label") || placeholder;
    if (ariaLabel) input.setAttribute("aria-label", ariaLabel);

    for (const name of ["required", "disabled", "readonly", "min", "max"]) {
      if (!this.hasAttribute(name)) continue;
      if (["required", "disabled", "readonly"].includes(name)) input[name === "readonly" ? "readOnly" : name] = true;
      else input.setAttribute(name, this.getAttribute(name));
    }

    const hidden = document.createElement("input");
    hidden.type = "hidden";
    const hiddenId = this.getAttribute("hidden-id");
    if (hiddenId) hidden.id = hiddenId;
    const fieldName = this.getAttribute("name");
    if (fieldName) hidden.name = fieldName;
    if (key) hidden.dataset.dateValue = key;
    if (this.hasAttribute("data-date-required")) hidden.dataset.dateRequired = this.getAttribute("data-date-required") || "true";
    if (this.hasAttribute("value")) hidden.value = this.getAttribute("value") || "";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "date-open-btn";
    button.append(pickerIcon("calendar"));
    if (this.messages.open) button.setAttribute("aria-label", this.messages.open);
    button.setAttribute("data-arya-internal", "true");

    this._input = input;
    this._hidden = hidden;
    this._button = button;
    this.append(input, hidden, button);
    const textBox = window.AryaTextBox?.textbox;
    if (!textBox?.init) throw new Error("Base TextBox آریا پیش از Calendar Picker بارگذاری نشده است.");
    this._textboxApi = textBox.init(input, { type: "text", startAdornment: button, clearable: true, requiredAfterInteraction: true });

    input.addEventListener("click", () => this.open());
    button.addEventListener("click", () => this.open());
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        this.open();
      }
    });
    input.addEventListener("change", () => this.commit());
    input.addEventListener("blur", () => this.commit());
    hidden.addEventListener("change", () => {
      const value = hidden.value;
      const date = value ? new Date(value + "T00:00:00Z") : null;
      if (this._input && document.activeElement !== this._input) {
        const display = value ? this.adapter.format(value) : "";
        if (this._textboxApi) this._textboxApi.update({ value: display });
        else this._input.value = display;
      }
      this.dispatchEvent(new CustomEvent("arya-change", {
        detail: { value, date },
        bubbles: true,
        composed: true
      }));
    });

    this._form = hidden.form || this.closest("form");
    if (this._form) {
      this._resetHandler = () => setTimeout(() => this.refresh(), 0);
      this._form.addEventListener("reset", this._resetHandler);
    }
    this.refresh();
    AryaCalendarPicker.installGlobalListeners();
  }

  disconnectedCallback() {
    if (this._form && this._resetHandler) this._form.removeEventListener("reset", this._resetHandler);
    if (AryaCalendarPicker._active === this) this.close(false);
    this._form = null;
    this._resetHandler = null;
    this._input = null;
    this._hidden = null;
    this._button = null;
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this._input || !this._hidden) return;
    if (name === "data-date-key") {
      if (newValue) {
        this._input.dataset.dateKey = newValue;
        this._hidden.dataset.dateValue = newValue;
      } else {
        delete this._input.dataset.dateKey;
        delete this._hidden.dataset.dateValue;
      }
      return;
    }
    if (name === "data-date-required") {
      if (newValue === null) delete this._hidden.dataset.dateRequired;
      else this._hidden.dataset.dateRequired = newValue || "true";
      return;
    }
    if (name === "name") {
      if (newValue === null) this._hidden.removeAttribute("name");
      else this._hidden.name = newValue;
      return;
    }
    if (name === "value") {
      this.value = newValue ?? "";
      return;
    }
    if (name === "display-id") {
      this._input.id = newValue || "";
      return;
    }
    if (name === "hidden-id") {
      this._hidden.id = newValue || "";
      return;
    }
    if (["required", "disabled", "readonly"].includes(name)) {
      const property = name === "readonly" ? "readOnly" : name;
      this._input[property] = newValue !== null;
      this._textboxApi?.update({ required: this._input.required, disabled: this._input.disabled, readOnly: this._input.readOnly });
      if (name === "disabled") this._hidden.disabled = newValue !== null;
      return;
    }
    if (["placeholder", "min", "max", "inputmode", "aria-label"].includes(name)) {
      if (newValue === null) this._input.removeAttribute(name);
      else this._input.setAttribute(name, newValue);
    }
  }

  get adapter() { return window.AryaDateAdapter || null; }
  get calendar() { return this.adapter?.currentCalendar?.() || "persian"; }
  get input() { return this._input; }
  get hiddenInput() { return this._hidden; }
  get form() { return this._hidden?.form ?? this.closest("form"); }
  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(value) { this.toggleAttribute("disabled", !!value); }
  get required() { return this.hasAttribute("required"); }
  set required(value) { this.toggleAttribute("required", !!value); }
  get date() { return this.value ? new Date(this.value + "T00:00:00Z") : null; }

  get value() {
    return this._hidden?.value ?? this.getAttribute("value") ?? "";
  }

  set value(value) {
    const next = String(value ?? "");
    if (this._hidden) this._hidden.value = next;
    if (this._input) {
      const display = next && this.adapter ? this.adapter.format(next) : next;
      if (this._textboxApi) this._textboxApi.update({ value: display });
      else this._input.value = display;
      this._input.setCustomValidity("");
    } else if (next) this.setAttribute("value", next);
    else this.removeAttribute("value");
  }

  focus(options) { this._input?.focus(options); }

  open() {
    if (!this._input || this.disabled || this._input.readOnly || !this.adapter) return;
    AryaCalendarPicker._active?.close(false);
    AryaCalendarPicker._active = this;
    this.append(AryaCalendarPicker.popup);
    this._input.setAttribute("aria-expanded", "true");
    const iso = this.value || this.adapter.today();
    this._activeDateMonth = this.adapter.fromISODate(iso) || this.adapter.fromISODate(this.adapter.today());
    this._activeDateFocus = this.value || this.adapter.today();
    this._selectionMode = null;
    this.render();
    const popup = AryaCalendarPicker.popup;
    this._pickerSession = this._textboxApi.openPicker({
      popup,
      onClose: ({ restoreFocus }) => this.finishClose(restoreFocus),
      onPosition: () => this.positionPopup(popup)
    });
    if (this.calendar === "persian" && !customElements.get("kashi-calendar")) {
      customElements.whenDefined("kashi-calendar").then(() => {
        if (AryaCalendarPicker._active === this) this.render();
      });
    }
  }

  close(restoreFocus = false) {
    if (this._pickerSession?.active) {
      this._pickerSession.close(restoreFocus);
      return;
    }
    this.finishClose(restoreFocus);
  }

  finishClose(restoreFocus = false) {
    const popup = AryaCalendarPicker.popup;
    this._pickerSession = null;
    popup.classList.add("hidden");
    popup.classList.remove("is-above", "is-inline-end");
    if (AryaCalendarPicker._active === this) AryaCalendarPicker._active = null;
    this._activeDateMonth = null;
    this._activeDateFocus = null;
    this._selectionMode = null;
    if (restoreFocus) this._input?.focus({ preventScroll: true });
  }

  positionPopup(popup) {
    const rect = this.getBoundingClientRect();
    const width = popup.offsetWidth;
    const height = popup.offsetHeight;
    const rtl = getComputedStyle(this).direction === "rtl";
    const inlineOverflow = rtl ? rect.right - width < 0 : rect.left + width > window.innerWidth;
    const above = window.innerHeight - rect.bottom < height + 6 && rect.top > height + 6;
    popup.classList.toggle("is-inline-end", inlineOverflow);
    popup.classList.toggle("is-above", above);
  }

  inRange(iso) {
    const min = this._input?.getAttribute("min");
    const max = this._input?.getAttribute("max");
    return !iso || ((!min || iso >= min) && (!max || iso <= max));
  }

  commit() {
    if (!this._input || !this._hidden || !this.adapter) return false;
    const raw = this._input.value.trim();
    if (!raw) {
      if (this._textboxApi && !this._textboxApi.validate()) return false;
      this._input.setCustomValidity("");
      if (this._hidden.value) {
        this._hidden.value = "";
        this._hidden.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return true;
    }
    const iso = this.adapter.parse(raw, this.calendar);
    if (!iso || !this.inRange(iso)) {
      this._input.setCustomValidity(this.messages.invalid);
      this._input.reportValidity();
      return false;
    }
    this._input.setCustomValidity("");
    this._input.value = this.adapter.format(iso, this.calendar);
    if (this._hidden.value !== iso) {
      this._hidden.value = iso;
      this._hidden.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return true;
  }

  refresh() {
    if (!this._input || !this._hidden) return;
    if (this._hidden.value) {
      const display = this.adapter ? this.adapter.format(this._hidden.value, this.calendar) : this._hidden.value;
      if (this._textboxApi) this._textboxApi.update({ value: display });
      else this._input.value = display;
      this._input.setCustomValidity("");
    } else if (document.activeElement !== this._input) {
      if (this._textboxApi) this._textboxApi.update({ value: "" });
      else this._input.value = "";
    }
    if (AryaCalendarPicker._active === this) this.close(false);
  }

  step(delta) {
    if (!this.adapter) return null;
    const iso = this.value || this.adapter.parse(this._input?.value || "", this.calendar);
    const date = iso ? this.adapter.fromISODate(iso) : null;
    if (!date) return null;
    date.setUTCDate(date.getUTCDate() + delta);
    const next = this.adapter.toIsoDate(date);
    if (!this.inRange(next)) return null;
    this.value = next;
    this._hidden?.dispatchEvent(new Event("change", { bubbles: true }));
    return this.adapter.format(next, this.calendar);
  }

  select(iso) {
    if (!this.inRange(iso)) return;
    this.value = iso;
    this._input?.setCustomValidity("");
    this._input?.dispatchEvent(new Event("input", { bubbles: true }));
    this._input?.dispatchEvent(new Event("change", { bubbles: true }));
    this._hidden?.dispatchEvent(new Event("change", { bubbles: true }));
    this.close(true);
  }

  makeButton(label, aria, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    if (aria) button.setAttribute("aria-label", aria);
    button.setAttribute("data-arya-internal", "true");
    button.addEventListener("click", action);
    return button;
  }

  renderKashiCalendar(popup, selected, min, max) {
    const calendar = document.createElement("kashi-calendar");
    calendar.classList.add("arya-kashi-scope");
    calendar.setAttribute("data-arya-internal", "true");
    calendar.setAttribute("digits", "fa");
    calendar.setAttribute("value", selected || this.adapter.today());
    if (min) calendar.setAttribute("min", min);
    if (max) calendar.setAttribute("max", max);
    if (this.messages.dialog) calendar.setAttribute("label", this.messages.dialog);
    if (this.messages.today) calendar.setAttribute("today-label", this.messages.today);
    calendar.addEventListener("kashi-change", event => this.select(event.detail?.value ?? ""));
    popup.append(calendar);
    if (this.messages.clear) {
      const foot = document.createElement("div");
      foot.className = "date-picker-foot";
      foot.append(this.makeButton(this.messages.clear, this.messages.clear, () => this.select("")));
      popup.append(foot);
    }
  }

  render() {
    if (AryaCalendarPicker._active !== this || !this._activeDateMonth || !this.adapter) return;
    const popup = AryaCalendarPicker.popup;
    if (popup.parentElement !== this) this.append(popup);
    const adapter = this.adapter;
    const calendar = this.calendar;
    const selected = this.value;
    const today = adapter.today();
    const min = this._input.getAttribute("min");
    const max = this._input.getAttribute("max");
    popup.replaceChildren();

    const bounds = adapter.monthBounds(this._activeDateMonth, calendar);
    if (!bounds?.first || !bounds?.last) return;
    const isGregorian = calendar === "gregory";
    const firstWeekday = isGregorian ? 0 : 6;
    const weekAnchor = new Date(Date.UTC(2026, 0, isGregorian ? 4 : 3));
    const week = Array.from({ length: 7 }, (_, index) =>
      new Intl.DateTimeFormat(dateLocale(), { weekday: "short", timeZone: "UTC" })
        .format(new Date(weekAnchor.getTime() + index * 86400000)));
    const offset = (bounds.first.getUTCDay() - firstWeekday + 7) % 7;
    const count = Math.round((bounds.last - bounds.first) / 86400000) + 1;
    const current = adapter.parts(adapter.toIsoDate(this._activeDateMonth), calendar);
    if (!current) return;

    const head = document.createElement("div");
    head.className = "date-picker-head";
    const previousMonth = this.makeButton("‹", this.messages.previous, () => this.changeMonth(-1));
    previousMonth.dataset.dateNav = "-1";
    head.append(previousMonth);
    const month = this.makeButton(adapter.monthLabel(current.year, current.month, calendar), this.messages.month, () => {
      this._selectionMode = this._selectionMode === "month" ? null : "month";
      this.render();
    });
    month.className = "date-picker-month";
    month.dataset.value = String(current.month);
    month.setAttribute("aria-haspopup", "grid");
    month.setAttribute("aria-expanded", String(this._selectionMode === "month"));
    month.setAttribute("data-arya-internal", "true");
    head.append(month);
    const year = this.makeButton(new Intl.NumberFormat(dateLocale(), { useGrouping: false }).format(current.year), this.messages.year, () => {
      this._selectionMode = this._selectionMode === "year" ? null : "year";
      this.render();
    });
    year.className = "date-picker-year";
    year.dataset.value = String(current.year);
    year.setAttribute("aria-haspopup", "grid");
    year.setAttribute("aria-expanded", String(this._selectionMode === "year"));
    year.setAttribute("data-arya-internal", "true");
    const nextMonth = this.makeButton("›", this.messages.next, () => this.changeMonth(1));
    nextMonth.dataset.dateNav = "1";
    head.append(year, nextMonth);
    popup.append(head);

    if (this._selectionMode) {
      const selectionGrid = document.createElement("div");
      selectionGrid.className = "date-picker-selection-grid";
      selectionGrid.dataset.mode = this._selectionMode;
      selectionGrid.id = "date-picker-" + this._selectionMode + "-grid";
      selectionGrid.setAttribute("role", "grid");
      selectionGrid.setAttribute("aria-label", this._selectionMode === "month" ? this.messages.month : this.messages.year);
      const values = this._selectionMode === "month"
        ? Array.from({ length: 12 }, (_, index) => index + 1)
        : Array.from({ length: 31 }, (_, index) => current.year - 15 + index);
      for (const value of values) {
        const choice = document.createElement("button");
        choice.type = "button";
        choice.className = "date-picker-choice";
        choice.setAttribute("role", "gridcell");
        choice.setAttribute("data-arya-internal", "true");
        const selectedChoice = this._selectionMode === "month" ? value === current.month : value === current.year;
        choice.setAttribute("aria-selected", String(selectedChoice));
        choice.textContent = this._selectionMode === "month"
          ? adapter.monthLabel(current.year, value, calendar)
          : new Intl.NumberFormat(dateLocale(), { useGrouping: false }).format(value);
        if (this._selectionMode === "month") choice.dataset.dateMonth = String(value);
        else choice.dataset.dateYear = String(value);
        choice.addEventListener("click", () => {
          this._activeDateMonth = adapter.monthStart(
            this._selectionMode === "year" ? value : current.year,
            this._selectionMode === "month" ? value : current.month,
            calendar
          );
          this._activeDateFocus = null;
          this._selectionMode = null;
          this.render();
        });
        selectionGrid.append(choice);
      }
      popup.append(selectionGrid);
      popup.classList.remove("hidden");
      this.positionPopup(popup);
      selectionGrid.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
      return;
    }

    const grid = document.createElement("div");
    grid.className = "date-picker-grid";
    grid.setAttribute("role", "grid");
    const title = adapter.monthLabel(current.year, current.month, calendar) + " " + current.year;
    grid.setAttribute("aria-label", title);
    for (const label of week) {
      const weekday = document.createElement("span");
      weekday.className = "date-picker-weekday";
      weekday.setAttribute("role", "columnheader");
      weekday.textContent = label;
      grid.append(weekday);
    }
    for (let index = 0; index < 42; index++) {
      const day = index - offset + 1;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "date-picker-day";
      button.setAttribute("data-arya-internal", "true");
      if (day < 1 || day > count) {
        button.classList.add("empty");
        button.tabIndex = -1;
        button.setAttribute("aria-hidden", "true");
        grid.append(button);
        continue;
      }
      const date = new Date(bounds.first.getTime() + (day - 1) * 86400000);
      const iso = adapter.toIsoDate(date);
      const parts = adapter.parts(iso, calendar);
      const disabled = !!((min && iso < min) || (max && iso > max) || this.disabled);
      const isSelected = iso === selected;
      const focused = iso === (this._activeDateFocus || selected || today);
      if (isSelected) button.classList.add("selected");
      if (iso === today) button.classList.add("today");
      button.dataset.dateIso = iso;
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-label", adapter.format(iso, calendar));
      button.setAttribute("aria-selected", String(isSelected));
      button.setAttribute("aria-current", iso === today ? "date" : "false");
      button.setAttribute("aria-disabled", String(disabled));
      button.tabIndex = focused && !disabled ? 0 : -1;
      button.disabled = disabled;
      button.textContent = new Intl.NumberFormat(dateLocale()).format(parts.day);
      button.addEventListener("click", () => this.select(iso));
      grid.append(button);
    }
    popup.append(grid);

    if (this.messages.today || this.messages.clear) {
      const foot = document.createElement("div");
      foot.className = "date-picker-foot";
      if (this.messages.today) foot.append(this.makeButton(this.messages.today, this.messages.today, () => this.select(today)));
      if (this.messages.clear) foot.append(this.makeButton(this.messages.clear, this.messages.clear, () => this.select("")));
      popup.append(foot);
    }
    popup.classList.remove("hidden");
    this.positionPopup(popup);
    const focusTarget = popup.querySelector('[data-date-iso][tabindex="0"]') || popup.querySelector('[data-date-iso]:not([disabled])');
    focusTarget?.focus({ preventScroll: true });
  }

  changeMonth(delta) {
    const next = this.adapter.addMonths(this.adapter.toIsoDate(this._activeDateMonth), delta, this.calendar);
    this._activeDateMonth = next ? this.adapter.fromISODate(next) : null;
    this._activeDateFocus = null;
    this._selectionMode = null;
    this.render();
  }

  clear() { this.select(""); }
}

if (!customElements.get("arya-calendar-picker")) customElements.define("arya-calendar-picker", AryaCalendarPicker);
window.refreshDateControls=()=>document.querySelectorAll("arya-calendar-picker").forEach(control=>control.refresh());
