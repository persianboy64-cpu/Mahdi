import fs from "node:fs/promises";
import assert from "node:assert/strict";
import path from "node:path";

const root="IRP-V1/src/IRP.Api/wwwroot";
const read=relative=>fs.readFile(path.join(root,relative),"utf8");
const [index,loader,sw,manifestText,text,date,time,modernControls]=await Promise.all([
 read("index.html"),read("js/arya-module-loader.js"),read("sw.js"),read("modules/manifest.json"),read("controls/text.js"),read("controls/date.js"),read("controls/time.js"),read("js/modern-controls-v2.js")
]);
const manifest=JSON.parse(manifestText);
const controls=manifest.modules?.modernControls;
assert.equal(manifest.version,"1.0.24","PWA module manifest version is current");
assert.equal(controls?.version,"2.0.16","PWA ModernControls version is current");
assert.match(index,/arya-module-loader\.js\?v=1\.0\.3/,"PWA shell references the current module loader");
assert.match(index,/arya-pwa-registration\.js/,"PWA shell registers its service worker");
assert.match(loader,/manifest\.json\?v=1\.0\.25/,"Module loader requests the current manifest");
assert.match(sw,/arya-shell-v89/,"Service worker cache version is incremented");
assert.match(sw,/modules\/manifest\.json\?v=1\.0\.25/,"Service worker app shell references the current manifest");
assert.match(sw,/arya-module-loader\.js\?v=1\.0\.3/,"Service worker app shell references the current loader");

const required={
 coreScript:"/controls/core.js?v=1.0.1",
 textScript:"/controls/text.js?v=1.0.3",
 coreStylesheet:"/controls/controls.css?v=1.0.6",
 script:"/js/modern-controls-v2.js?v=2.0.17",
 dateScript:"/controls/date.js?v=1.0.6",
 timeScript:"/controls/time.js?v=1.0.2"
};
assert.match(text,/formatJalaliDateTime/,"PWA TextBox formats DateTime");
assert.match(text,/mode==="datetime"/,"PWA TextBox validates DateTime");
assert.match(date,/isDateTimeKind/,"PWA DatePicker preserves DateTime time");
assert.match(time,/isDateTimeKind/,"PWA TimePicker preserves DateTime date");
assert.match(modernControls,/DateTime:"datetime"/,"PWA API exposes DateTime InputKind");
assert.match(modernControls,/Currency:"currency"/,"PWA API exposes Currency InputKind");
assert.match(modernControls,/Percentage:"percentage"/,"PWA API exposes Percentage InputKind");
assert.match(text,/currency:"money"/,"PWA TextBox maps Currency to money formatting");
assert.match(text,/percentage:"decimal"/,"PWA TextBox maps Percentage to decimal formatting");
for(const [key,value] of Object.entries(required)){
 assert.equal(controls?.[key],value,`PWA manifest ${key} points to the current control asset`);
 assert.ok(manifest.precache?.includes(value),`PWA precaches ${key}`);
 const asset=value.split("?")[0].replace(/^\//,"");
 await read(asset);
}
console.log("Arya PWA controls contract: DateTime contract, versioning and "+(8+Object.keys(required).length*3)+" asset checks passed.");
