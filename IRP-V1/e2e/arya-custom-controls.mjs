/* وضعیت مرحله A: آزمون مرورگری قرارداد مستقل arya-* در عرض موبایل/دسکتاپ و تم روشن/تیره؛ انتظار رویداد arya-ready پیش از mount ثبت می‌شود تا race نداشته باشد. تغییر بعدی نیازمند تأیید مالک پروژه است. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../src/IRP.Api/wwwroot/", import.meta.url));
const types = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const server = createServer(async (req, res) => {
  try {
    const requestPath = (req.url || "/").split("?")[0];
    if (requestPath === "/__test__") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end('<!doctype html><html lang="fa" dir="rtl" data-theme="light"><head><meta charset="utf-8"></head><body></body></html>');
      return;
    }
    const path = normalize(decodeURIComponent(requestPath)).replace(/^([.][.][/\\])+/, "");
    const file = join(root, path === "/" ? "index.html" : path);
    if (!file.startsWith(root)) throw new Error("Invalid path");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(`http://127.0.0.1:${address.port}/__test__`);
  await page.addStyleTag({ url: "/arya/arya-textbox.css" });
  await page.addStyleTag({ url: "/controls/adornments.css" });
  await page.addScriptTag({ url: "/arya/arya-textbox.js" });
  await page.addStyleTag({ url: "/vendor/kashi/kashi.nofont.css" });
  await page.addStyleTag({ url: "/arya/arya-controls.css" });
  await page.addScriptTag({ url: "/arya/arya-controls.js", type: "module" });
  await page.waitForFunction(() => !!window.AryaControls);
  const result = await page.evaluate(async () => {
    const tags = window.AryaControls.components;
    await Promise.all(tags.map(tag => window.AryaControls.whenDefined(tag)));
    const host = document.createElement("div");
    document.body.append(host);
    const instances = [];
    for (const tag of tags) {
      const ready = new Promise((resolve, reject) => {
        const onReady = event => {
          if (event.target?.localName !== tag) return;
          clearTimeout(timer);
          host.removeEventListener("arya-ready", onReady);
          resolve(event);
        };
        const timer = setTimeout(() => {
          host.removeEventListener("arya-ready", onReady);
          reject(new Error("arya-ready timeout: " + tag));
        }, 5000);
        host.addEventListener("arya-ready", onReady);
      });
      const control = window.AryaControls.mount(tag, host, { name: "test-" + tag, "aria-label": "کنترل آزمایشی" });
      instances.push(control);
      await ready;
    }
    const switchControl = instances.find(control => control.localName === "arya-switch");
    const checkboxControl = instances.find(control => control.localName === "arya-checkbox");
    const fileUploadControl = instances.find(control => control.localName === "arya-file-upload");
    const timeInstance = instances.find(control => control.localName === "arya-time-picker");
    const timeUsesBaseTextBox = !!timeInstance?.inputElement?.parentElement?.classList.contains("arya-modern-field") && !!timeInstance.inputElement.parentElement.querySelector("[data-arya-textbox-clear]") && !!timeInstance.inputElement.parentElement.querySelector(".arya-time-open-btn");
    switchControl.tabIndex = 0;
    switchControl.focus();
    const keyboardFocusable = document.activeElement === switchControl;
    checkboxControl.checked = false;
    let checkboxChangeForwarded = false;
    checkboxControl.addEventListener("change", () => { checkboxChangeForwarded = true; });
    checkboxControl.firstElementChild.querySelector("input").click();
    const combo = document.createElement("arya-combobox");
    combo.setAttribute("label", "فهرست آزمایشی");
    const option = document.createElement("option");
    option.value = "sample";
    option.textContent = "گزینه آزمایشی";
    combo.append(option);
    host.append(combo);
    await new Promise(resolve => combo.addEventListener("arya-ready", resolve, { once: true }));
    await new Promise(resolve => setTimeout(resolve, 0));
    const select = document.createElement("arya-select");
    select.setAttribute("name", "compat-select");
    select.options = [{ value: "one", label: "اول" }, { value: "two", label: "دوم" }];
    const form = document.createElement("form"); form.append(select); host.append(form);
    await new Promise(resolve => select.addEventListener("arya-ready", resolve, { once: true }));
    await new Promise(resolve => setTimeout(resolve, 0));
    select.value = "two";
    const selectedIndexWorks = select.selectedIndex === 1 && select.options[1]?.text === "دوم";
    const extra = document.createElement("option"); extra.value = "three"; extra.textContent = "سوم"; select.add(extra);
    const addWorks = select.options.length === 3;
    const changeEvents = []; select.addEventListener("change", () => changeEvents.push(select.value));
    select.value = "one"; select.dispatchEvent(new Event("change", { bubbles: true }));
    const formValue = new FormData(form).get("compat-select");
    select.value = "two"; form.reset(); await new Promise(resolve => setTimeout(resolve, 0));
    const resetValue = select.value;
    // وضعیت: رگرسیون چیدمان Base TextBox پس از بارگذاری CSS قدیمی adornments؛ قاب و Clear باید تحت مالکیت arya-textbox.css بمانند.
    const textboxLayoutRoot = document.createElement("div");
    textboxLayoutRoot.id = "textbox-layout-test";
    const textboxLayoutInput = document.createElement("input");
    textboxLayoutInput.setAttribute("aria-label", "آزمون چیدمان TextBox");
    const textboxActionButton = document.createElement("button");
    textboxActionButton.type = "button";
    textboxActionButton.className = "arya-text-test-action";
    textboxActionButton.textContent = "⌕";
    textboxActionButton.setAttribute("data-arya-internal", "true");
    textboxLayoutRoot.append(textboxLayoutInput);
    host.append(textboxLayoutRoot);
    const textboxLayoutApi = window.AryaTextBox.textbox.init(textboxLayoutInput, { type: "text", startAdornment: textboxActionButton });
    textboxLayoutApi.value = "sample";
    const textboxLayoutCreated = !!textboxLayoutApi.host.querySelector("[data-arya-textbox-clear]") && !!textboxLayoutApi.host.querySelector(".arya-text-test-action");
    const managedRows = [{ value: "one", label: "One", canEdit: true, canDelete: true }];
    const managedCalls = [];
    let managedCanManage = true;
    window.AryaControls.configureLists({
      canManage: () => managedCanManage,
      async load(key) { managedCalls.push("load:" + key); return managedRows.slice(); },
      async add(key, name) { managedCalls.push("add:" + key + ":" + name); managedRows.push({ value: "two", label: name || "Two", canEdit: true, canDelete: true }); },
      async edit(key, row, source, name) { managedCalls.push("edit:" + key + ":" + row.value + ":" + name); row.label = name; },
      async remove(key, row) { managedCalls.push("remove:" + key + ":" + row.value); const index = managedRows.findIndex(item => item.value === row.value); if (index >= 0) managedRows.splice(index, 1); },
      async restore(key) { managedCalls.push("restore:" + key); },
      error(error) { throw error; }
    });
    const managed = document.createElement("arya-combobox");
    managed.setAttribute("data-arya-list", "sample-list");
    host.append(managed);
    await new Promise(resolve => managed.addEventListener("arya-ready", resolve, { once: true }));
    await new Promise(resolve => setTimeout(resolve, 20));
    const managedInput = managed.firstElementChild.querySelector("input");
    const managedListInitiallyClosed = managed.firstElementChild.querySelector('[role="listbox"]')?.hidden === true;
    managedInput.value = "Two";
    managedInput.dispatchEvent(new Event("input", { bubbles: true }));
    const managedListOpensOnInput = managed.firstElementChild.querySelector('[role="listbox"]')?.hidden === false;
    const managedAddButton = managed.querySelector(".arya-combobox-actions button");
    managedAddButton.click();
    await new Promise(resolve => setTimeout(resolve, 20));
    const managedOptionsLoaded = managed.options.some(option => option.value === "one");
    const managedAddWorks = managed.options.some(option => option.value === "two") && managedCalls.includes("add:sample-list:Two");
    const managedActionsVisible = !managed._listEditButton.hidden && !managed._listDeleteButton.hidden;
    managed._listEditButton.click();
    const managedInlineEditOpened = !managed._listEditInput.hidden && managed._listEditInput.value === "Two";
    managed._listEditInput.value = "Two updated";
    managed._listSaveButton.click();
    await new Promise(resolve => setTimeout(resolve, 20));
    const managedEditWorks = managedCalls.includes("edit:sample-list:two:Two updated") &&
      managed.options.some(option => option.value === "two" && option.label === "Two updated");
    managed._listDeleteButton.click();
    await new Promise(resolve => setTimeout(resolve, 20));
    const managedDeleteWorks = managedCalls.includes("remove:sample-list:two") && !managed.options.some(option => option.value === "two");
    managedCanManage = false;
    managed.updateManagedActions();
    const managedActionsHidden = managed._listToolbar.hidden && managed._listAddButton.hidden &&
      managed._listEditButton.hidden && managed._listDeleteButton.hidden;
    window.AryaControls.configureLists({
      canManage: () => true,
      async load() { return managedRows.slice(); }
    });
    await managed.refreshManagedOptions();
    const unavailableActionsHidden = managed._listToolbar.hidden && managed._listAddButton.hidden &&
      managed._listEditButton.hidden && managed._listDeleteButton.hidden;
    const uploadInput = fileUploadControl.firstElementChild.querySelector("input[type=file]");
    const transfer = new DataTransfer(); transfer.items.add(new File(["sample"], "sample.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    uploadInput.files = transfer.files; uploadInput.dispatchEvent(new Event("change", { bubbles: true }));
    const fileUploadRead = fileUploadControl.files[0]?.name === "sample.xlsx";
    const uploadCalls = [];
    const uploader = async file => { uploadCalls.push(file.name); };
    fileUploadControl.uploader = uploader;
    let fileClearChange = false;
    let fileClearInput = false;
    let fileClearNativeChange = false;
    fileUploadControl.addEventListener("arya-change", event => {
      if (Array.isArray(event.detail?.files) && event.detail.files.length === 0) fileClearChange = true;
    });
    fileUploadControl.addEventListener("input", () => { fileClearInput = true; });
    fileUploadControl.addEventListener("change", () => { fileClearNativeChange = true; });
    const fileClearReady = new Promise(resolve => fileUploadControl.addEventListener("arya-ready", resolve, { once: true }));
    fileUploadControl.value = "";
    await fileClearReady;
    const fileUploadCleared = fileUploadControl.files.length === 0 &&
      fileClearChange && fileClearInput && fileClearNativeChange &&
      fileUploadControl.uploader === uploader;
    const afterClearInput = fileUploadControl.firstElementChild.querySelector("input[type=file]");
    const afterClearTransfer = new DataTransfer();
    afterClearTransfer.items.add(new File(["again"], "after-clear.txt", { type: "text/plain" }));
    afterClearInput.files = afterClearTransfer.files;
    afterClearInput.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 0));
    const fileUploaderPreserved = uploadCalls.includes("after-clear.txt");
    const timeControl = document.createElement("arya-time-picker");
    timeControl.setAttribute("seconds-label", "ثانیه");
    timeControl.setAttribute("name", "sample-time");
    timeControl.setAttribute("value", "13:45");
    timeControl.setAttribute("step", "1");
    const timeForm = document.createElement("form"); timeForm.append(timeControl); host.append(timeForm);
    await new Promise(resolve => timeControl.addEventListener("arya-ready", resolve, { once: true }));
    const timeValue = timeControl.value;
    const timeFormValue = new FormData(timeForm).get("sample-time");
    timeControl.value = "14:20";
    const timeSetWorks = timeControl.value === "14:20";
    timeControl.inputElement.parentElement.querySelector("[data-arya-textbox-clear]")?.click();
    const timeClearWorks = timeControl.value === "";
    const timeQuickEntryChecks = {
      hourOnly: timeControl.commit("1") && timeControl.value === "01:00:00",
      hourMinute: timeControl.commit("1.1") && timeControl.value === "01:01:00",
      hourMinuteSecond: timeControl.commit("1.1.1") && timeControl.value === "01:01:01",
      invalidHourRejected: !timeControl.commit("24.0.0")
    };
    timeControl.value = "13:45";
    await timeControl.open();
    const timePopupDiagnostics = { registered: !!customElements.get("kashi-time-clock"), popup: !!timeControl.querySelector(".arya-time-picker-popup"), clock: !!timeControl.querySelector(".arya-time-picker-popup kashi-time-clock"), confirm: !!timeControl.querySelector(".arya-time-picker-popup .arya-time-confirm"), secondsInput: !!timeControl.querySelector(".arya-time-picker-popup .arya-time-seconds-field input"), expanded: timeControl.inputElement.getAttribute("aria-expanded"), disabled: timeControl.disabled, readOnly: timeControl.inputElement.readOnly, hostHidden: timeControl.inputElement.parentElement.querySelector("[data-arya-popup-host]")?.hidden };
    const timePopupWorks = timePopupDiagnostics.registered && timePopupDiagnostics.popup && timePopupDiagnostics.clock && timePopupDiagnostics.confirm && timePopupDiagnostics.secondsInput && timePopupDiagnostics.expanded === "true";
    const secondsInput = timeControl.querySelector(".arya-time-picker-popup .arya-time-seconds-field input");
    const clockInput = timeControl.querySelector(".arya-time-picker-popup kashi-time-clock");
    if (secondsInput && clockInput) {
      clockInput.value = "14:20";
      secondsInput.value = "9";
      timeControl.querySelector(".arya-time-picker-popup .arya-time-confirm")?.click();
    }
    const timeSecondsPickerWorks = timeControl.value === "14:20:09";
    timeControl.value = "13:45";
    await timeControl.open();
    timeControl.querySelector(".arya-time-picker-popup")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    const timeEscapeWorks = !timeControl.querySelector(".arya-time-picker-popup") &&
      timeControl.inputElement.getAttribute("aria-expanded") === "false" && timeControl.value === "13:45";
    timeForm.reset(); await new Promise(resolve => setTimeout(resolve, 0));
    const timeResetWorks = timeControl.value === "13:45";

    return {
      count: tags.length,
      allArya: tags.every(tag => tag.startsWith("arya-")),
      allComposed: instances.filter(control => !["arya-textbox", "arya-time-picker"].includes(control.localName)).every(control => control.firstElementChild?.localName === control.localName.replace("arya-", "kashi-")),
      timeUsesBaseTextBox,
      coreControlsPresent: ["arya-combobox","arya-select","arya-date-picker","arya-time-picker","arya-button","arya-checkbox","arya-radio-group","arya-textbox"].every(tag => tags.includes(tag)),
      keyboardFocusable,
      ariaLabelForwarded: switchControl.firstElementChild?.getAttribute("aria-label") === "کنترل آزمایشی",
      checkedPropertyForwarded: checkboxControl.checked === true && checkboxControl.firstElementChild?.checked === true,
      checkboxChangeForwarded,
      optionChildrenForwarded: combo.options.some(item => item.value === "sample"),
      selectNativeApi: selectedIndexWorks && addWorks,
      selectChangeForwarded: changeEvents.includes("one"),
      selectFormValue: formValue,
      selectResetValue: resetValue,
      fileUploadRead,
      fileUploadCleared,
      fileUploaderPreserved,
      timeValue,
      timeFormValue,
      timeSetWorks,
      timeClearWorks,
      timeQuickEntryChecks,
      timeSecondsPickerWorks,
      timePopupWorks,
      timePopupDiagnostics,
      timeEscapeWorks,
      timeResetWorks,
      managedOptionsLoaded,
      managedAddWorks,
      managedEditWorks,
      managedInlineEditOpened,
      managedDeleteWorks,
      managedListInitiallyClosed,
      managedListOpensOnInput,
      managedActionsVisible,
      managedActionsHidden,
      unavailableActionsHidden,
      textboxStandalone: !!window.AryaTextBox && !window.ModernControls && !window.ModernControlsCore && !window.AryaControlsCore,
      textboxTypes: Object.keys(window.AryaControls.textbox.types).length === 18,
      textboxLayoutCreated,
      textboxValue: (() => { const field = window.AryaControls.mount("arya-textbox", host, { type: "integer", value: "123", "aria-label": "ورودی مستقل" }); return field.value; })(),
      textboxParsed: (() => { const fields = host.querySelectorAll("arya-textbox"); return fields[fields.length - 1]?.parse(); })()
    };
  });
  if (result.count !== 32 || !result.allArya || !result.allComposed || !result.timeUsesBaseTextBox || !result.coreControlsPresent || !result.keyboardFocusable || !result.ariaLabelForwarded || !result.checkedPropertyForwarded || !result.checkboxChangeForwarded || !result.optionChildrenForwarded || !result.selectNativeApi || !result.selectChangeForwarded || result.selectFormValue !== "one" || result.selectResetValue !== "one" || !result.fileUploadRead || !result.fileUploadCleared || !result.fileUploaderPreserved || result.timeValue !== "13:45" || result.timeFormValue !== "13:45" || !result.timeSetWorks || !result.timeClearWorks || !Object.values(result.timeQuickEntryChecks || {}).every(Boolean) || !result.timeSecondsPickerWorks || !result.timePopupWorks || !result.timeEscapeWorks || !result.timeResetWorks || !result.managedOptionsLoaded || !result.managedAddWorks || !result.managedEditWorks || !result.managedInlineEditOpened || !result.managedDeleteWorks || !result.managedListInitiallyClosed || !result.managedListOpensOnInput || !result.managedActionsVisible || !result.managedActionsHidden || !result.unavailableActionsHidden || !result.textboxStandalone || !result.textboxTypes || !result.textboxLayoutCreated || result.textboxValue !== "123" || result.textboxParsed !== 123) {
    throw new Error("Independent Arya controls contract failed: " + JSON.stringify(result));
  }
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
      // وضعیت: آزمون اندازهٔ Layout دکمهٔ ComboBox پس از پایان transition؛ BoundingClientRect فقط برای تشخیص ثبت می‌شود، چون چرخش می‌تواند ابعاد بصری لحظه‌ای را بزرگ‌تر نشان دهد.
      const comboActions = await page.evaluate(async () => {
        const toggles = [...document.querySelectorAll("arya-combobox .k-combobox__toggle")];
        await Promise.all(toggles.flatMap(button =>
          button.getAnimations().map(animation => animation.finished.catch(() => undefined))
        ));
        return toggles.map((button, index) => {
        const rect = button.getBoundingClientRect();
        const style = getComputedStyle(button);
        const ancestors = [];
        for (let node = button; node && node !== document.documentElement; node = node.parentElement) {
          const computed = getComputedStyle(node);
          const box = node.getBoundingClientRect();
          ancestors.push({
            tag: node.localName,
            id: node.id || null,
            className: typeof node.className === "string" ? node.className : "",
            rect: { width: Number(box.width.toFixed(2)), height: Number(box.height.toFixed(2)), x: Number(box.x.toFixed(2)), y: Number(box.y.toFixed(2)) },
            offset: { width: node.offsetWidth, height: node.offsetHeight, clientWidth: node.clientWidth, clientHeight: node.clientHeight },
            display: computed.display,
            position: computed.position,
            boxSizing: computed.boxSizing,
            width: computed.width,
            minWidth: computed.minWidth,
            maxWidth: computed.maxWidth,
            height: computed.height,
            minHeight: computed.minHeight,
            maxHeight: computed.maxHeight,
            flex: computed.flex,
            alignSelf: computed.alignSelf,
            lineHeight: computed.lineHeight,
            padding: computed.padding,
            border: computed.borderWidth,
            transform: computed.transform,
            scale: computed.scale,
            rotate: computed.rotate,
            translate: computed.translate,
            animationName: computed.animationName,
            animationDuration: computed.animationDuration,
            animationPlayState: computed.animationPlayState,
            transitionProperty: computed.transitionProperty,
            transitionDuration: computed.transitionDuration,
            zoom: computed.zoom,
            writingMode: computed.writingMode
          });
        }
        return {
          index,
          host: button.closest("arya-combobox")?.outerHTML.slice(0, 1800) ?? null,
          button: { rect: { width: Number(rect.width.toFixed(2)), height: Number(rect.height.toFixed(2)) }, offsetWidth: button.offsetWidth, offsetHeight: button.offsetHeight, computedWidth: style.width, computedHeight: style.height, minWidth: style.minWidth, maxWidth: style.maxWidth, minHeight: style.minHeight, maxHeight: style.maxHeight, boxSizing: style.boxSizing, flex: style.flex, alignSelf: style.alignSelf, lineHeight: style.lineHeight, padding: style.padding, border: style.borderWidth, transform: style.transform, scale: style.scale, rotate: style.rotate, translate: style.translate, animationName: style.animationName, animationDuration: style.animationDuration, animationPlayState: style.animationPlayState, transitionProperty: style.transitionProperty, transitionDuration: style.transitionDuration, zoom: style.zoom, matchesActive: button.matches(":active"), matchesHover: button.matches(":hover"), animations: button.getAnimations().map(animation => ({ playState: animation.playState, currentTime: animation.currentTime, effect: animation.effect?.getComputedTiming?.() })), marginInlineStart: style.marginInlineStart, marginInlineEnd: style.marginInlineEnd },
          ancestors
        };
        });
      });
      if (!comboActions.length || comboActions.some(item => item.button.offsetWidth !== 30 || item.button.offsetHeight !== 30 || item.button.computedWidth !== "30px" || item.button.computedHeight !== "30px" || item.button.marginInlineStart !== "0px" || item.button.marginInlineEnd !== "0px")) {
        throw new Error("Combobox action sizing failed at " + width + "px in " + theme + " theme: " + JSON.stringify(comboActions));
      }
      const textboxLayout = await page.evaluate(() => {
        const field = document.querySelector("#textbox-layout-test .arya-modern-field");
        const input = field?.querySelector("input");
        const clear = field?.querySelector("[data-arya-textbox-clear]");
        const action = field?.querySelector(".arya-text-test-action");
        if (!field || !input || !clear || !action) return { found: false };
        const hostRect = field.getBoundingClientRect();
        const inputRect = input.getBoundingClientRect();
        const clearRect = clear.getBoundingClientRect();
        const actionRect = action.getBoundingClientRect();
        const style = getComputedStyle(clear);
        const overlaps = inputRect.left < clearRect.right - 1 && inputRect.right > clearRect.left + 1;
        return {
          found: true,
          host: { width: hostRect.width, height: hostRect.height, display: getComputedStyle(field).display },
          input: { left: inputRect.left, right: inputRect.right, width: inputRect.width },
          action: { left: actionRect.left, right: actionRect.right, width: actionRect.width, height: actionRect.height },
          clear: { left: clearRect.left, right: clearRect.right, width: clearRect.width, height: clearRect.height, position: style.position, flex: style.flex, display: style.display },
          actionRightOfInput: actionRect.left >= inputRect.right - 1,
          clearLeftOfInput: clearRect.right <= inputRect.left + 1,
          overlaps
        };
      });
      if (!textboxLayout.found || textboxLayout.host.display !== "flex" || Math.abs(textboxLayout.host.height - 40) > 1 || textboxLayout.clear.position !== "static" || textboxLayout.clear.width !== 30 || textboxLayout.clear.height !== 30 || textboxLayout.clear.display === "none" || !textboxLayout.actionRightOfInput || !textboxLayout.clearLeftOfInput || textboxLayout.overlaps) {
        throw new Error("Standalone TextBox layout failed at " + width + "px in " + theme + " theme: " + JSON.stringify(textboxLayout));
      }
      const overflow = await page.evaluate(() => {
        const offenders = [...document.querySelectorAll("body *")].map(element => {
          const rect = element.getBoundingClientRect();
          return { tag: element.localName, id: element.id, className: typeof element.className === "string" ? element.className : "", left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), position: getComputedStyle(element).position };
        }).filter(item => item.right > window.innerWidth + 1 || item.left < -1).slice(0, 20);
        return { has: document.documentElement.scrollWidth > window.innerWidth + 1, scrollWidth: document.documentElement.scrollWidth, viewport: window.innerWidth, offenders };
      });
      if (overflow.has) throw new Error("Horizontal overflow at " + width + "px in " + theme + " theme: " + JSON.stringify(overflow));
    }
  }
  if (errors.length) throw new Error("Browser console errors: " + errors.join(" | "));
  console.log("Independent Arya controls passed:", JSON.stringify(result));
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
