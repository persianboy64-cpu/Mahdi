/* وضعیت: آزمون مرورگری قرارداد مستقل arya-*؛ فقط کنترل‌های جدید را می‌آزماید و به Modern Controls وابسته نیست. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../src/IRP.Api/wwwroot/", import.meta.url));
const types = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent((req.url || "/").split("?")[0])).replace(/^([.][.][/\\])+/, "");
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
  await page.goto(`http://127.0.0.1:${address.port}/`);
  await page.addScriptTag({ url: "/arya/arya-controls.js", type: "module" });
  await page.waitForFunction(() => !!window.AryaControls);
  const result = await page.evaluate(async () => {
    const tags = window.AryaControls.components;
    await Promise.all(tags.map(tag => window.AryaControls.whenDefined(tag)));
    const host = document.createElement("div");
    document.body.append(host);
    const control = window.AryaControls.mount("arya-switch", host, { label: "آزمون مستقل", name: "test-switch" }, { value: true });
    await new Promise(resolve => control.addEventListener("arya-ready", resolve, { once: true }));
    return {
      count: tags.length,
      allArya: tags.every(tag => tag.startsWith("arya-")),
      noKashiPublicTags: tags.every(tag => !customElements.get(tag).__proto__?.name?.startsWith("Kashi")),
      wrapperTag: control.localName,
      innerTag: control.firstElementChild?.localName,
      value: control.value
    };
  });
  if (result.count !== 24 || !result.allArya || result.wrapperTag !== "arya-switch" || result.innerTag !== "kashi-switch") {
    throw new Error("Independent Arya controls contract failed: " + JSON.stringify(result));
  }
  if (errors.length) throw new Error("Browser console errors: " + errors.join(" | "));
  console.log("Independent Arya controls passed:", JSON.stringify(result));
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
