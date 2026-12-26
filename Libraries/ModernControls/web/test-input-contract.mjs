// وضعیت: آزمون مرورگری قرارداد InputKind و ActionButtonKind؛ تغییر بعدی فقط با تأیید مالک پروژه.
import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));
page.on("console", message => { if (message.type() === "error") pageErrors.push("console: " + message.text()); });

try {
  const html = resolve("Libraries/ModernControls/web/test-input-contract.html");
  await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
  await page.waitForTimeout(500);
  const bootstrap = await page.evaluate(() => ({
    version: window.ModernControls?.version || null,
    dateTimeKind: window.ModernControls?.InputKind?.DateTime || null,
    modules: window.ModernControls?.modules?.() || [],
    emailMarker: document.querySelector("#email")?.getAttribute("data-mc-modern") || null,
    inputKindApi: !!window.ModernControls?.InputKind,
    configureApi: typeof window.ModernControls?.configureInput
  }));
  if (bootstrap.version !== "2.4.1" || bootstrap.dateTimeKind !== "datetime" || !bootstrap.emailMarker) {
    throw new Error("Library bootstrap failed: " + JSON.stringify(bootstrap) + " | " + pageErrors.join(" | "));
  }

  const results = await page.evaluate(async () => {
    const passed = [];
    const assert = (condition, message) => {
      if (!condition) throw new Error(message);
      passed.push(message);
    };
    const get = id => document.getElementById(id);
    const inputEvent = el => el.dispatchEvent(new Event("input", { bubbles: true }));
    const blur = el => el.dispatchEvent(new Event("blur", { bubbles: true }));
    const delay = () => new Promise(resolve => setTimeout(resolve, 40));

    const email = get("email");
    email.value = "not-an-email"; inputEvent(email); blur(email);
    assert(!email.checkValidity(), "Email kind rejects invalid addresses");
    email.value = "user@example.com"; inputEvent(email); blur(email);
    assert(email.checkValidity(), "Email kind accepts valid addresses");
    assert(email.type === "email", "Email kind selects email input semantics");
    assert(!email.closest(".mc-modern-input").querySelector(".mc-input-action"), "Hidden action button remains independent from Email kind");

    const phone = get("phone");
    phone.value = "123"; inputEvent(phone); blur(phone);
    assert(!phone.checkValidity(), "Phone kind rejects invalid numbers");
    phone.value = "02112345678"; inputEvent(phone); blur(phone);
    assert(phone.checkValidity(), "Phone kind accepts valid landline numbers");

    const mobile = get("mobile");
    mobile.value = "09123456789"; inputEvent(mobile); blur(mobile);
    assert(mobile.checkValidity(), "Mobile kind accepts valid mobile numbers");

    const national = get("national");
    national.value = "0010010009"; inputEvent(national); blur(national);
    assert(national.checkValidity(), "NationalCode kind validates checksum");

    const integer = get("integer");
    integer.value = "12a3"; inputEvent(integer);
    assert(integer.value === "123", "Integer kind filters non-numeric characters");

    const number = get("number");
    number.value = "12.5"; inputEvent(number); blur(number);
    assert(number.checkValidity(), "Number kind accepts decimal values");

    const money = get("money");
    money.value = "1234567.89"; inputEvent(money); blur(money);
    assert(money.checkValidity(), "Money kind accepts decimal monetary values");

    const password = get("password");
    assert(password.type === "password", "Password kind enables password masking");

    const url = get("url");
    url.value = "https://example.com"; inputEvent(url); blur(url);
    assert(url.checkValidity(), "Url kind accepts a valid URL");

    const date = get("date");
    const dateTrigger = date.closest(".mc-modern-date")?.querySelector(".mc-date-trigger");
    assert(!!dateTrigger && !dateTrigger.hidden, "DatePicker action is visible when explicitly enabled");
    dateTrigger.click(); await delay();
    assert(!!document.querySelector(".mc-date-popup") && !document.querySelector(".mc-date-popup").hidden, "DatePicker action opens the shared calendar popup");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    const dateHidden = get("dateHidden");
    const hiddenDateTrigger = dateHidden.closest(".mc-modern-date")?.querySelector(".mc-date-trigger");
    assert(!!hiddenDateTrigger && hiddenDateTrigger.hidden, "DatePicker action can be hidden without changing Date input kind");
    dateHidden.value = "1405/13/01"; blur(dateHidden);
    assert(!dateHidden.checkValidity(), "Date validation remains active when its action button is hidden");

    const actionOnlyEmail = get("actionOnlyEmail");
    assert(actionOnlyEmail.type === "email", "DatePicker action does not overwrite Email input semantics");
    actionOnlyEmail.value = "user@example.com"; blur(actionOnlyEmail);
    assert(actionOnlyEmail.checkValidity(), "DatePicker action does not impose date validation on Email kind");
    const actionOnlyTrigger = actionOnlyEmail.closest(".mc-modern-date")?.querySelector(".mc-date-trigger,.mc-input-action");
    assert(!!actionOnlyTrigger && !actionOnlyTrigger.hidden, "DatePicker action works independently of Email kind");
    actionOnlyTrigger.click(); await delay();
    const datePopup=[...document.querySelectorAll(".mc-date-popup")].find(p=>!p.hidden);
    const dateDiag={inputMark:actionOnlyEmail.getAttribute("data-mc-modern"),kind:actionOnlyEmail.dataset.mcInputKind,actionKind:actionOnlyEmail.dataset.mcActionButtonKind,host:actionOnlyEmail.closest(".mc-modern-date")?.className,field:actionOnlyEmail.closest(".mc-control-entry")?.className,trigger:actionOnlyTrigger?.className,expanded:actionOnlyTrigger?.getAttribute("aria-expanded"),popupExists:!!datePopup,visiblePopupCount:[...document.querySelectorAll(".mc-date-popup")].filter(p=>!p.hidden).length};
    assert(!!datePopup && !datePopup.hidden, "Action-only DatePicker opens without changing the input kind: "+JSON.stringify(dateDiag));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    const actionOnlyTimeEmail = get("actionOnlyTimeEmail");
    assert(actionOnlyTimeEmail.type === "email", "TimePicker action preserves Email input type");
    actionOnlyTimeEmail.value = "user@example.com"; blur(actionOnlyTimeEmail);
    assert(actionOnlyTimeEmail.checkValidity(), "TimePicker action does not impose time validation on Email kind");
    const actionOnlyTimeTrigger = actionOnlyTimeEmail.closest(".mc-modern-time")?.querySelector(".mc-time-trigger,.mc-input-action");
    assert(!!actionOnlyTimeTrigger && !actionOnlyTimeTrigger.hidden, "TimePicker action is attached independently to Email kind");
    actionOnlyTimeTrigger.click(); await delay();
    const visibleTimePanel=[...document.querySelectorAll(".mc-time-panel")].find(p=>!p.hidden);
    const actionTimeDiag={kind:actionOnlyTimeEmail.dataset.mcInputKind,action:actionOnlyTimeEmail.dataset.mcActionButtonKind,host:actionOnlyTimeEmail.closest(".mc-modern-time")?.className,trigger:actionOnlyTimeTrigger?.className,expanded:actionOnlyTimeTrigger?.getAttribute("aria-expanded"),panels:[...document.querySelectorAll(".mc-time-panel")].map(p=>({hidden:p.hidden,host:p.parentElement?.className}))};
    assert(!!visibleTimePanel, "Action-only TimePicker opens its panel: "+JSON.stringify(actionTimeDiag));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    const time = get("time");
    const timeTrigger = time.closest(".mc-modern-time")?.querySelector(".mc-time-trigger");
    assert(!!timeTrigger && !timeTrigger.hidden, "TimePicker action is visible when explicitly enabled");
    timeTrigger.click(); await delay();
    const timePanel=[...document.querySelectorAll(".mc-time-panel")].find(p=>!p.hidden);
    const timeDiag={kind:time.dataset.mcInputKind,action:time.dataset.mcActionButtonKind,host:time.closest(".mc-modern-time")?.className,trigger:timeTrigger?.className,expanded:timeTrigger?.getAttribute("aria-expanded"),panels:[...document.querySelectorAll(".mc-time-panel")].map(p=>({hidden:p.hidden,host:p.parentElement?.className}))};
    assert(!!timePanel, "TimePicker action opens its picker panel: "+JSON.stringify(timeDiag));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    const dateTime = get("dateTime");
    dateTime.value = "1405/01/01 08:30"; inputEvent(dateTime); blur(dateTime);
    assert(dateTime.checkValidity(), "DateTime kind accepts a valid Jalali date and time");
    dateTime.value = "1405/13/01 08:30"; inputEvent(dateTime); blur(dateTime);
    assert(!dateTime.checkValidity(), "DateTime kind rejects an invalid Jalali date");
    dateTime.value = "1405/01/01 25:30"; inputEvent(dateTime); blur(dateTime);
    assert(!dateTime.checkValidity(), "DateTime kind rejects an invalid 24-hour time");
    dateTime.value = "1405/01/01 08:30"; inputEvent(dateTime);
    const dateTimeTrigger = dateTime.closest(".mc-modern-date")?.querySelector(".mc-input-action");
    assert(!!dateTimeTrigger && !dateTimeTrigger.hidden, "DatePicker action is available on DateTime");
    dateTimeTrigger.click(); await delay();
    const dateTimePopup = [...document.querySelectorAll(".mc-date-popup")].find(p => !p.hidden);
    assert(!!dateTimePopup, "DateTime DatePicker opens the shared calendar");
    dateTimePopup.querySelector(".mc-date-day[data-date-iso]")?.click(); await delay();
    assert(dateTime.value.endsWith("08:30"), "DateTime DatePicker preserves the time component");

    const dateTimeTime = get("dateTimeTime");
    dateTimeTime.value = "1405/01/01 08:30"; inputEvent(dateTimeTime); blur(dateTimeTime);
    const dateTimeTimeTrigger = dateTimeTime.closest(".mc-modern-time")?.querySelector(".mc-time-trigger");
    assert(!!dateTimeTimeTrigger && !dateTimeTimeTrigger.hidden, "TimePicker action is available on DateTime");
    assert(!dateTimeTime.closest(".mc-modern-input").querySelector(".mc-clear"), "DateTime can hide its clear button");
    dateTimeTimeTrigger.click(); await delay();
    const dateTimePanel = [...document.querySelectorAll(".mc-time-panel")].find(p => !p.hidden);
    assert(!!dateTimePanel, "DateTime TimePicker opens its time panel");
    dateTimePanel.querySelector(".mc-time-step")?.click();
    dateTimePanel.querySelector(".mc-time-accept")?.click(); await delay();
    assert(dateTimeTime.value.startsWith("1405/01/01 09:30"), "DateTime TimePicker preserves the date component");

    const custom = get("custom");
    let actionKind = "";
    custom.addEventListener("mc:action-button", event => actionKind = event.detail.kind);
    custom.closest(".mc-modern-input").querySelector(".mc-input-action").click();
    assert(actionKind === "custom", "Custom action dispatches a typed action event");

    const noClear = get("noClear");
    assert(!noClear.closest(".mc-modern-input").querySelector(".mc-clear"), "ShowClearButton false removes the clear action");

    return passed;
  });

  if (pageErrors.length) throw new Error("Browser runtime errors: " + pageErrors.join(" | "));
  console.log("ModernControls input contract: " + results.length + " assertions passed.");
  for (const result of results) console.log("PASS " + result);
} finally {
  await browser.close();
}
