/* وضعیت مرحله C: نسخه و commit منبع Kashi از IRP-V1/kashi-version.json خوانده و با بستهٔ build شده تطبیق داده می‌شود؛ third_party فقط خواندنی است. تغییر بعدی نیازمند تأیید مالک پروژه است. */
/* وضعیت مرحله A: سازندهٔ بستهٔ آفلاین کنترل‌ها و فونت Kashi؛ third_party فقط خوانده می‌شود و فایل‌های فونت با هش محتوا بسته‌بندی می‌شوند. تغییر این بخش فقط با تأیید مالک پروژه مجاز است. */
import { createHash } from "node:crypto";
import { cp, copyFile, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const kashiRoot = join(repoRoot, "third_party", "kashi");
const elementsRoot = join(kashiRoot, "packages", "elements");
const cssRoot = join(kashiRoot, "packages", "css");
const fontRoot = join(kashiRoot, "packages", "font");
const fontCssSource = join(fontRoot, "kashi.css");
const cdnSource = join(elementsRoot, "dist", "cdn");
const cssSource = join(cssRoot, "dist", "kashi.nofont.css");
const licenseSource = join(kashiRoot, "LICENSE");
const wwwroot = join(repoRoot, "IRP-V1", "src", "IRP.Api", "wwwroot");
const vendorRoot = join(wwwroot, "vendor", "kashi");
const vendorElements = join(vendorRoot, "elements");
const manifestPath = join(wwwroot, "modules", "manifest.json");
const versionPinPath = join(repoRoot, "IRP-V1", "kashi-version.json");

async function walk(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await walk(path));
    else found.push(path);
  }
  return found;
}

const pin = JSON.parse(await readFile(versionPinPath, "utf8"));
if (pin.repository !== "Sepantapouya/Kashi" || pin.package !== "@kashi-ui/elements" || !/^[0-9a-f]{40}$/.test(pin.commit ?? "")) {
  throw new Error("مرجع نسخهٔ Kashi در IRP-V1/kashi-version.json معتبر نیست.");
}
const pkg = JSON.parse(await readFile(join(elementsRoot, "package.json"), "utf8"));
const version = pkg.version;
if (!version || version !== pin.version) {
  throw new Error("نسخهٔ سورس Kashi (" + (version ?? "نامشخص") + ") با نسخهٔ مرجع (" + pin.version + ") یکسان نیست.");
}
for (const required of [join(cdnSource, "kashi-elements.js"), cssSource, fontCssSource, licenseSource]) {
  try { await readFile(required); } catch { throw new Error("خروجی Kashi ساخته نشده است: " + required); }
}

await mkdir(vendorRoot, { recursive: true });
await rm(vendorElements, { recursive: true, force: true });
await cp(cdnSource, vendorElements, { recursive: true });
await copyFile(cssSource, join(vendorRoot, "kashi.nofont.css"));
await copyFile(licenseSource, join(vendorRoot, "LICENSE"));

let bundledFontCss = await readFile(fontCssSource, "utf8");
const fontUrls = [...new Set([...bundledFontCss.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(match => match[1]))];
if (fontUrls.length < 3) throw new Error("فایل‌های فونت Kashi به‌طور کامل معرفی نشده‌اند.");
const fontRuntimeAssets = [];
for (const fontUrl of fontUrls) {
  if (!fontUrl.startsWith("./fonts/")) throw new Error("مسیر فونت Kashi خارج از پوشهٔ fonts است: " + fontUrl);
  const fontRelativePath = fontUrl.slice(2).split("/").join(sep);
  const fontSourcePath = resolve(fontRoot, fontRelativePath);
  if (!fontSourcePath.startsWith(resolve(fontRoot) + sep)) throw new Error("مسیر فونت Kashi نامعتبر است: " + fontUrl);
  const fontBytes = await readFile(fontSourcePath);
  const fontHash = createHash("sha256").update(fontBytes).digest("hex").slice(0, 16);
  const fontDestination = join(vendorRoot, fontRelativePath);
  await mkdir(dirname(fontDestination), { recursive: true });
  await copyFile(fontSourcePath, fontDestination);
  bundledFontCss = bundledFontCss.replaceAll(fontUrl, fontUrl + "?v=" + fontHash);
  fontRuntimeAssets.push("/vendor/kashi/" + fontRelativePath.split(sep).join("/") + "?v=" + fontHash);
}
await writeFile(join(vendorRoot, "kashi-font.css"), bundledFontCss, "utf8");
for (const notice of ["OFL.txt", "FONTLOG.txt", "THIRD-PARTY-NOTICES.txt", "AUTHORS.txt", "CONTRIBUTORS.txt"]) {
  try { await copyFile(join(fontRoot, notice), join(vendorRoot, notice)); } catch {}
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.version = "1.0.57";
manifest.modules ??= {};
manifest.modules.aryaControls = {
  enabled: true,
  version: "1.0.0",
  engineVersion: version,
  engineCommit: pin.commit,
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
  ...fontRuntimeAssets,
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
console.log("Arya Custom Controls 1.0.0 / Kashi " + version + " (" + pin.commit + "): " + runtimeAssets.length + " offline assets registered, including " + fontRuntimeAssets.length + " hashed font files.");
