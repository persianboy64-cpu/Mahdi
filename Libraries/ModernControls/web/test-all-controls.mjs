// وضعیت: آزمون مرورگری اجرای مستقل هر هشت کنترل ModernControls؛ تغییر بعدی فقط با تأیید مالک پروژه.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("dialog", async dialog => {
    errors.push("Native browser dialog was opened: " + dialog.type());
    await dialog.dismiss();
  });

  await page.goto(pathToFileURL(resolve("Libraries/ModernControls/web/demo.html")).href, { waitUntil: "load" });
  await page.waitForTimeout(500);
  const diagnostics = await page.evaluate(() => ({
    api: !!window.ModernControls,
    version: window.ModernControls?.version || null,
    modules: window.ModernControls?.modules?.() || [],
    status: document.querySelector("#status")?.textContent || ""
  }));
  const requiredModules = ["combo", "listbox", "date", "time", "button", "checkbox", "radio", "file", "typed-input", "date-input", "time-input"];
  if (!diagnostics.api || !requiredModules.every(name => diagnostics.modules.includes(name))) {
    throw new Error("ModernControls failed to initialize: " + JSON.stringify(diagnostics) + " | " + errors.join(" | "));
  }
  const modules = diagnostics.modules;
  assert.deepEqual(modules, ["combo", "listbox", "date", "time", "button", "checkbox", "radio", "file", "typed-input", "date-input", "time-input"]);

  const combo = page.locator("#combo");
  const comboInput = page.locator(".mc-combo-input").first();
  await comboInput.click();
  await page.locator(".mc-combo-popup").filter({ visible: true }).waitFor();
  await comboInput.fill("لودر");
  await page.locator(".mc-combo-option").filter({ hasText: "لودر" }).first().click();
  assert.equal(await combo.inputValue(), "2");

  const list = page.locator("#listbox");
  const listSearch = page.locator(".mc-listbox-search").first();
  await listSearch.fill("خرداد");
  await page.locator(".mc-listbox-option").filter({ hasText: "خرداد" }).first().click();
  assert.deepEqual(await list.evaluate(el => [...el.selectedOptions].map(option => option.value)), ["c"]);

  await page.locator(".mc-date-trigger").first().click();
  await page.locator(".mc-date-popup").filter({ visible: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".mc-date-popup").filter({ visible: true }).waitFor({ state: "hidden" });

  await page.locator(".mc-time-trigger").first().click();
  await page.locator(".mc-time-panel").filter({ visible: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".mc-time-panel").filter({ visible: true }).waitFor({ state: "hidden" });

  await page.locator("#sampleButton").click();
  assert.equal(await page.locator("#status").textContent(), "موفق: رویداد دکمه دریافت شد.");
  await page.locator("#sampleCheckbox").check();
  assert.equal(await page.locator("#sampleCheckbox").isChecked(), true);
  await page.locator('input[name="sampleRadio"][value="2"]').check();
  assert.equal(await page.locator('input[name="sampleRadio"][value="2"]').isChecked(), true);
  assert.equal(await page.locator("#file").getAttribute("type"), "file");

  if (errors.length) throw new Error("Browser runtime errors: " + errors.join(" | "));
  console.log("ModernControls standalone browser: all conformance checks passed.");
  console.log("PASS all eight modules initialize");
  console.log("PASS ComboBox search and selection");
  console.log("PASS ListBox search and selection");
  console.log("PASS DatePicker popup and Escape");
  console.log("PASS TimePicker popup and Escape");
  console.log("PASS Button, Checkbox, Radio and FilePicker");
  console.log("PASS no native browser dialogs or runtime errors");
} finally {
  await browser.close();
}
