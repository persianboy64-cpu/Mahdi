/* وضعیت: سازندهٔ بستهٔ آفلاین آریا؛ third_party فقط خوانده می‌شود و فقط کنترل‌های مستقل Arya/Kashi در manifest خروجی ثبت می‌شوند. */
import { cp, copyFile, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const kashiRoot = join(repoRoot, "third_party", "kashi");
const elementsRoot = join(kashiRoot, "packages", "elements");
const cssRoot = join(kashiRoot, "packages", "css");
const cdnSource = join(elementsRoot, "dist", "cdn");
const cssSource = join(cssRoot, "dist", "kashi.nofont.css");
const licenseSource = join(kashiRoot, "LICENSE");
const fontPackageRoot = join(kashiRoot, "packages", "font");
const kashiFontSource = join(fontPackageRoot, "fonts", "Main", "Kashi", "Webfonts", "Kashi-Variable.woff2");
const kashiFontLicenseSource = join(fontPackageRoot, "OFL.txt");
const wwwroot = join(repoRoot, "IRP-V1", "src", "IRP.Api", "wwwroot");
const vendorRoot = join(wwwroot, "vendor", "kashi");
const vendorElements = join(vendorRoot, "elements");
const manifestPath = join(wwwroot, "modules", "manifest.json");

async function walk(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await walk(path));
    else found.push(path);
  }
  return found;
}

const pkg = JSON.parse(await readFile(join(elementsRoot, "package.json"), "utf8"));
const version = pkg.version;
if (!version) throw new Error("نسخهٔ بستهٔ Kashi مشخص نیست.");
for (const required of [join(cdnSource, "kashi-elements.js"), cssSource, licenseSource, kashiFontSource, kashiFontLicenseSource]) {
  try { await readFile(required); } catch { throw new Error("خروجی Kashi ساخته نشده است: " + required); }
}

await mkdir(vendorRoot, { recursive: true });
await rm(vendorElements, { recursive: true, force: true });
await cp(cdnSource, vendorElements, { recursive: true });
await copyFile(cssSource, join(vendorRoot, "kashi.nofont.css"));
await copyFile(licenseSource, join(vendorRoot, "LICENSE"));
const fontVendorRoot = join(vendorRoot, "fonts");
await mkdir(fontVendorRoot, { recursive: true });
await copyFile(kashiFontSource, join(fontVendorRoot, "Kashi-Variable.woff2"));
await copyFile(kashiFontLicenseSource, join(vendorRoot, "Kashi-OFL.txt"));
await writeFile(join(vendorRoot, "kashi-font.css"),
  '@font-face {\\n' +
  '  font-family: "Kashi";\\n' +
  '  src: url("/vendor/kashi/fonts/Kashi-Variable.woff2") format("woff2-variations"), url("/vendor/kashi/fonts/Kashi-Variable.woff2") format("woff2");\\n' +
  '  font-weight: 100 900;\\n' +
  '  font-stretch: 100% 125%;\\n' +
  '  font-style: normal;\\n' +
  '  font-display: swap;\\n' +
  '}\\n', "utf8");

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.version = "1.0.57";
manifest.modules ??= {};
manifest.modules.aryaControls = {
  enabled: true,
  version: "1.0.0",
  engineVersion: version,
  script: "/arya/arya-controls.js",
  stylesheet: "/vendor/kashi/kashi.nofont.css",
  themeStylesheet: "/arya/arya-controls.css"
};
const runtimeAssets = [
  "/arya/arya-controls.js",
  "/arya/arya-controls.css",
  "/arya/arya-time-picker.js",
  "/vendor/kashi/kashi.nofont.css",
  "/vendor/kashi/kashi-font.css",
  "/vendor/kashi/fonts/Kashi-Variable.woff2",
  ...(await walk(vendorElements))
    .filter(path => path.endsWith(".js"))
    .map(path => "/vendor/kashi/elements/" + relative(vendorElements, path).split(sep).join("/"))
];
manifest.precache = [
  ...(manifest.precache ?? []).filter(asset =>
    !["/arya/kashi-controls.js", "/arya/kashi-arya.css"].includes(asset) &&
    !asset.startsWith("/vendor/kashi/") &&
    !asset.startsWith("/arya/arya-controls")
  ),
  ...runtimeAssets
];
manifest.precache = [...new Set(manifest.precache)];
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log("Arya Custom Controls 1.0.0 / Kashi " + version + ": " + runtimeAssets.length + " offline assets registered.");
