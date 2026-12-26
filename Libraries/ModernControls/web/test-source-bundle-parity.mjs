// وضعیت: آزمون هم‌ترازی رجیستری و قراردادهای سورس ماژولار با بسته اجرایی؛ تغییر بعدی فقط با تأیید مالک پروژه.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = "Libraries/ModernControls/web/";
const [registry, input, date, time, bundle] = await Promise.all([
  readFile(root + "src/registry.js", "utf8"),
  readFile(root + "src/input.js", "utf8"),
  readFile(root + "src/date.js", "utf8"),
  readFile(root + "src/time.js", "utf8"),
  readFile(root + "modern-controls.js", "utf8")
]);

const registrationPattern = /(?:window\.ModernControls\.)?(?:registerControl|register)\("([^"]+)"/g;
const names = source => [...source.matchAll(registrationPattern)].map(match => match[1]);
assert.deepEqual(names(registry), names(bundle), "Source and bundle control registration order differs");

for (const name of ["combo", "listbox", "date", "time", "button", "checkbox", "radio", "file", "typed-input", "date-input", "time-input"]) {
  assert(names(registry).includes(name), "Missing source registration: " + name);
}
for (const source of [registry, bundle]) {
  assert(source.includes('DateTime:"datetime"'), "DateTime InputKind is missing");
  assert(source.includes('version:"2.4.1"'), "ModernControls version is not synchronized");
  assert(source.includes("orderedModules()"), "Typed input must be initialized before picker modules");
}
for (const [label, source] of [["input source", input], ["bundle", bundle]]) {
  assert(source.includes('"datetime"'), label + " does not support DateTime");
  assert(source.includes("ModernControlsDateParser"), label + " does not validate Jalali dates");
}
for (const [label, source] of [["date source", date], ["bundle", bundle]]) {
  assert(source.includes("isDateTimeKind"), label + " does not preserve DateTime when selecting a date");
  assert(source.includes("currentTime"), label + " does not preserve time when selecting a date");
}
for (const [label, source] of [["time source", time], ["bundle", bundle]]) {
  assert(source.includes("isDateTimeKind"), label + " does not preserve DateTime when selecting a time");
  assert(source.includes("ModernControlsDateParser?.today"), label + " cannot initialize the date part");
  assert(source.includes("if(clear)clear.addEventListener"), label + " has an unguarded optional clear button");
}
assert(bundle.includes('register("date-input"') && bundle.includes("modules.date(context)"), "Bundle date picker is not using the shared date module");
assert(bundle.includes('register("time-input"') && bundle.includes("modules.time(context)"), "Bundle time picker is not using the shared time module");

console.log("ModernControls source/bundle parity: all registration, DateTime, picker and clear-button checks passed.");
