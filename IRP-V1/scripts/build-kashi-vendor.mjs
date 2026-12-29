/* وضعیت: سازندهٔ بستهٔ آفلاین Kashi برای آریا؛ سورس third_party فقط خوانده می‌شود و خروجی نسخه‌دار در wwwroot/vendor/kashi قرار می‌گیرد. */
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
for (const required of [join(cdnSource, "kashi-elements.js"), cssSource, licenseSource]) {
  try { await readFile(required); } catch { throw new Error("خروجی Kashi ساخته نشده است: " + required); }
}

await mkdir(vendorRoot, { recursive: true });
await rm(vendorElements, { recursive: true, force: true });
await cp(cdnSource, vendorElements, { recursive: true });
await copyFile(cssSource, join(vendorRoot, "kashi.nofont.css"));
await copyFile(licenseSource, join(vendorRoot, "LICENSE"));

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.version = "1.0.47";
manifest.modules ??= {};
manifest.modules.modernControls ??= {};
manifest.modules.modernControls.kashi = {
  enabled: true,
  version,
  script: "/arya/kashi-controls.js",
  stylesheet: "/vendor/kashi/kashi.nofont.css",
  themeStylesheet: "/arya/kashi-arya.css"
};
const runtimeAssets = [
  "/arya/kashi-controls.js",
  "/arya/kashi-arya.css",
  "/vendor/kashi/kashi.nofont.css",
  ...(await walk(vendorElements))
    .filter((path) => path.endsWith(".js"))
    .map((path) => "/vendor/kashi/elements/" + relative(vendorElements, path).split(sep).join("/"))
];
manifest.precache = [...new Set([...(manifest.precache ?? []), ...runtimeAssets])];
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log("Kashi " + version + ": " + runtimeAssets.length + " offline assets registered.");
