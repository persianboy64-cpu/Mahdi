// وضعیت: آزمون مرورگری قرارداد ورودی آریا؛ تغییر بعدی فقط با تأیید مالک پروژه.
import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });

try {
  const html = resolve("IRP-V1/e2e/arya-input-contract.html");
  await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
  await page.waitForFunction(() =>
    window.AryaModernControls?.version === "2.4.1" &&
    document.querySelector("#email")?.getAttribute("data-arya-modern") === "text"
  );

  const passed = await page.evaluate(async () => {
    const results = [];
    const assert = (condition, label) => {
      if (!condition) throw new Error(label);
      results.push(label);
    };
    const get = id => document.getElementById(id);
    const input = el => el.dispatchEvent(new Event("input", { bubbles: true }));
    const blur = el => el.dispatchEvent(new Event("blur", { bubbles: true }));
    const delay = () => new Promise(resolve => setTimeout(resolve, 50));

    assert(!!window.AryaModernControls.InputKind && !!window.AryaModernControls.ActionButtonKind, "InputKind and ActionButtonKind APIs are exposed");
    assert(window.AryaModernControls.InputKind.DateTime === "datetime", "DateTime InputKind is exposed");
    assert(window.AryaModernControls.InputKind.Currency === "currency" && window.AryaModernControls.InputKind.Percentage === "percentage", "Currency and Percentage InputKinds are exposed");

    const email=get("email");
    email.value="invalid";input(email);blur(email);
    assert(!email.checkValidity(),"Email kind rejects invalid addresses");
    email.value="user@example.com";input(email);blur(email);
    assert(email.checkValidity(),"Email kind accepts valid addresses");

    const phone=get("phone");
    phone.value="02112345678";input(phone);blur(phone);
    assert(phone.checkValidity(),"Phone kind accepts landline format");

    const mobile=get("mobile");
    mobile.value="09123456789";input(mobile);blur(mobile);
    assert(mobile.checkValidity(),"Mobile kind accepts mobile format");

    const national=get("national");
    national.value="0010010009";input(national);blur(national);
    assert(national.checkValidity(),"NationalCode kind validates checksum");

    const integer=get("integer");
    integer.value="12a3";input(integer);
    assert(integer.value==="123","Integer kind removes invalid characters");

    const number=get("number");
    number.value="12.5";input(number);blur(number);
    assert(number.checkValidity(),"Number kind accepts decimal values");

    const money=get("money");
    money.value="1234567";input(money);blur(money);
    assert(money.checkValidity()&&money.value.includes(","),"Money kind applies grouped formatting");

    assert(get("password").type==="password","Password kind enables masking");

    const url=get("url");
    url.value="https://example.com";input(url);blur(url);
    assert(url.checkValidity(),"Url kind accepts a valid URL");

    const date=get("date");
    const dateTrigger=date.closest(".arya-date-host")?.querySelector(".arya-date-trigger");
    assert(!!dateTrigger&&!dateTrigger.hidden,"DatePicker action is visible when enabled");
    dateTrigger.click();await delay();
    assert(!!document.querySelector(".arya-date-popup")&&!document.querySelector(".arya-date-popup").hidden,"DatePicker action opens Jalali calendar");
    document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));

    const dateHidden=get("dateHidden");
    const hiddenTrigger=dateHidden.closest(".arya-date-host")?.querySelector(".arya-date-trigger");
    assert(!!hiddenTrigger&&hiddenTrigger.hidden,"DatePicker action can be hidden independently");
    dateHidden.value="1405/13/01";blur(dateHidden);
    assert(!dateHidden.checkValidity(),"Date validation remains active when action button is hidden");

    const currency=get("currency");
    currency.value="1234567.89";input(currency);blur(currency);
    assert(currency.dataset.aryaResolvedMode==="money"&&currency.value==="1,234,567.89"&&currency.checkValidity(),"Currency kind formats grouped decimal amounts");
    const percentage=get("percentage");
    percentage.value="12.5";input(percentage);blur(percentage);
    assert(percentage.dataset.aryaResolvedMode==="decimal"&&percentage.value==="12.5"&&percentage.checkValidity(),"Percentage kind validates decimal percentages");

    const dateTime=get("dateTime");
    dateTime.value="1405/01/01 08:30";input(dateTime);blur(dateTime);
    assert(dateTime.dataset.aryaResolvedMode==="datetime"&&dateTime.checkValidity(),"DateTime kind accepts valid Jalali date and 24-hour time");
    dateTime.value="1405/13/01 08:30";input(dateTime);blur(dateTime);
    assert(!dateTime.checkValidity(),"DateTime kind rejects an invalid Jalali date");
    dateTime.value="1405/01/01 25:30";input(dateTime);blur(dateTime);
    assert(!dateTime.checkValidity(),"DateTime kind rejects an invalid time");
    dateTime.value="1405/01/01 08:30";input(dateTime);
    const dateTimeDateAction=dateTime.closest(".arya-modern-field")?.querySelector(".arya-text-action");
    assert(!!dateTimeDateAction&&!dateTimeDateAction.hidden,"DatePicker action is available on DateTime");
    dateTimeDateAction.click();await delay();
    const dateTimePopup=[...document.querySelectorAll(".arya-date-popup")].find(p=>!p.hidden);
    assert(!!dateTimePopup,"DateTime DatePicker opens the Jalali calendar");
    dateTimePopup.querySelector(".arya-date-day[data-date-iso]")?.click();await delay();
    assert(dateTime.value.endsWith("08:30"),"DateTime DatePicker preserves the time component");

    const dateTimeTime=get("dateTimeTime");
    dateTimeTime.value="1405/01/01 08:30";input(dateTimeTime);blur(dateTimeTime);
    const dateTimeTimeAction=dateTimeTime.closest(".arya-modern-field")?.querySelector(".arya-text-action");
    assert(!!dateTimeTimeAction&&!dateTimeTimeAction.hidden,"TimePicker action is available on DateTime");
    assert(!dateTimeTime.closest(".arya-modern-field").querySelector(".arya-clear"),"DateTime can hide its clear button");
    dateTimeTimeAction.click();await delay();
    const dateTimePanel=[...document.querySelectorAll(".arya-time-panel")].find(p=>!p.hidden);
    assert(!!dateTimePanel,"DateTime TimePicker opens the time panel");
    dateTimePanel.querySelector(".arya-time-step")?.click();
    dateTimePanel.querySelector(".arya-time-accept")?.click();await delay();
    assert(dateTimeTime.value.startsWith("1405/01/01 09:30"),"DateTime TimePicker preserves the date component");

    const actionEmail=get("actionEmail");
    assert(actionEmail.dataset.aryaResolvedMode==="email","Email InputKind is retained with DatePicker action");
    actionEmail.value="user@example.com";input(actionEmail);blur(actionEmail);
    assert(actionEmail.checkValidity(),"DatePicker action does not replace Email validation");
    const dateAction=actionEmail.closest(".arya-modern-field")?.querySelector(".arya-text-action");
    assert(!!dateAction&&!dateAction.hidden,"DatePicker action is attached to an already typed TextBox");
    dateAction.click();await delay();
    const actionDatePopup=[...document.querySelectorAll(".arya-date-popup")].find(p=>!p.hidden);
    assert(!!actionDatePopup,"Action-only DatePicker opens without changing input behavior");
    document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));

    const actionTimeEmail=get("actionTimeEmail");
    assert(actionTimeEmail.dataset.aryaResolvedMode==="email","Email InputKind is retained with TimePicker action");
    actionTimeEmail.value="user@example.com";input(actionTimeEmail);blur(actionTimeEmail);
    assert(actionTimeEmail.checkValidity(),"TimePicker action does not replace Email validation");
    const timeAction=actionTimeEmail.closest(".arya-modern-field")?.querySelector(".arya-text-action");
    assert(!!timeAction&&!timeAction.hidden,"TimePicker action is attached to typed TextBox");
    timeAction.click();await delay();
    const visibleTimePanel=[...document.querySelectorAll(".arya-time-panel")].find(p=>!p.hidden);
    assert(!!visibleTimePanel,"Action-only TimePicker opens its panel");
    document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));

    const custom=get("custom");
    let actionKind="";
    custom.addEventListener("arya:action-button",e=>actionKind=e.detail.kind);
    custom.closest(".arya-modern-field").querySelector(".arya-text-action").click();
    assert(actionKind==="custom","Custom action dispatches a typed event");

    assert(!get("noClear").closest(".arya-modern-field").querySelector(".arya-clear"),"ShowClearButton false removes clear control");

    const dynamic=get("dynamic");
    window.AryaModernControls.configureInput(dynamic,{
      inputKind:window.AryaModernControls.InputKind.Email,
      showActionButton:true,
      actionButtonKind:window.AryaModernControls.ActionButtonKind.Custom,
      showClearButton:false
    });
    dynamic.value="user@example.com";input(dynamic);blur(dynamic);
    assert(dynamic.dataset.aryaResolvedMode==="email"&&dynamic.checkValidity(),"configureInput reconfigures an already initialized TextBox");
    assert(!dynamic.closest(".arya-modern-field").querySelector(".arya-clear"),"configureInput applies ShowClearButton");
    assert(!!dynamic.closest(".arya-modern-field").querySelector(".arya-text-action"),"configureInput applies independent action button");

    return results;
  });

  if(errors.length)throw new Error("Browser errors: "+errors.join(" | "));
  console.log("Arya app input contract: "+passed.length+" assertions passed.");
  for(const item of passed)console.log("PASS "+item);
} finally {
  await browser.close();
}
