/* وضعیت مرحله C: صفحهٔ controls-test.html نیز در version sync و پوستهٔ آفلاین قرار دارد تا کنترل‌های آزمون همیشه دارایی‌های هم‌نسخه بگیرند؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
/* وضعیت مرحله F: پس از تبدیل URLها به هش محتوا، ورودی‌های تکراری manifest حذف می‌شوند تا Cache.addAll با مسیر یکسان شکست نخورد؛ --check همین خروجی را راستی‌آزمایی می‌کند. تغییر بعدی نیازمند تأیید مالک پروژه است. */
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const web = path.join(root, 'src', 'IRP.Api', 'wwwroot');
const config = JSON.parse(fs.readFileSync(path.join(web, 'asset-versions.json'), 'utf8'));
if (!Number.isInteger(config.shellCacheVersion) || config.shellCacheVersion < 1) throw new Error('Invalid shellCacheVersion.');
if (!config.assets || typeof config.assets !== 'object' || Object.keys(config.assets).length === 0) throw new Error('No assets are configured for content-hash versioning.');
const indexPath = path.join(web, 'index.html');
const workerPath = path.join(web, 'sw.js');
const loaderPath = path.join(web, 'js', 'arya-module-loader.js');
const manifestPath = path.join(web, 'modules', 'manifest.json');
const loaderAsset = '/js/arya-module-loader.js';
const pagePaths = ['chart-builder.html', 'controls-test.html', 'desktop-dialog.html', 'online-setup.html', 'update-manager.html'];
let html = fs.readFileSync(indexPath, 'utf8');
let worker = fs.readFileSync(workerPath, 'utf8');
let loader = fs.readFileSync(loaderPath, 'utf8');
let moduleManifestText = fs.readFileSync(manifestPath, 'utf8');
const pages = Object.fromEntries(pagePaths.map(name => [name, fs.readFileSync(path.join(web, name), 'utf8')]));
const moduleManifest = JSON.parse(moduleManifestText);
if (!/^\d+\.\d+\.\d+$/.test(moduleManifest.version || '')) throw new Error('Invalid module manifest version.');
const hashes = {};
const replaceAsset = (asset, hash) => {
  const escaped = asset.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(escaped + '(?:\\?v=[^"\\s,]+)?', 'g');
  const replacement = asset + '?v=' + hash;
  let found = false;
  if (html.includes(asset)) { html = html.replace(pattern, replacement); found = true; }
  if (worker.includes(asset)) { worker = worker.replace(pattern, replacement); found = true; }
  if (moduleManifestText.includes(asset)) { moduleManifestText = moduleManifestText.replace(pattern, replacement); found = true; }
  for (const page of pagePaths) {
    if (pages[page].includes(asset)) { pages[page] = pages[page].replace(pattern, replacement); found = true; }
  }
  if (!found) throw new Error('Configured asset is not referenced by index.html, sw.js, modules/manifest.json or a page module: ' + asset);
};
for (const [asset, version] of Object.entries(config.assets).sort(([a], [b]) => a.localeCompare(b))) {
  if (!asset.startsWith('/') || !/^\d+\.\d+\.\d+$/.test(version) || asset.includes('..')) throw new Error('Invalid asset configuration: ' + asset);
  if (asset === loaderAsset) continue;
  const localPath = path.join(web, asset.slice(1).split('/').join(path.sep));
  if (!fs.existsSync(localPath) || !fs.statSync(localPath).isFile()) throw new Error('Configured asset does not exist: ' + asset);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(localPath)).digest('hex').slice(0, 16);
  replaceAsset(asset, hash);
  hashes[asset] = hash;
}
const normalizedManifestData = JSON.parse(moduleManifestText);
if (Array.isArray(normalizedManifestData.precache)) {
  normalizedManifestData.precache = [...new Set(normalizedManifestData.precache)];
}
const normalizedManifest = JSON.stringify(normalizedManifestData, null, 2) + '\n';
const fontAssets = (normalizedManifestData.precache || []).filter(asset => asset.startsWith('/vendor/kashi/fonts/'));
if (fontAssets.length < 3 || fontAssets.some(asset => !/\.woff2\?v=[a-f0-9]{16}$/.test(asset))) throw new Error('Kashi font assets are missing content-hash URLs from the offline manifest.');
const manifestHash = crypto.createHash('sha256').update(normalizedManifest, 'utf8').digest('hex').slice(0, 16);
const manifestUrl = '/modules/manifest.json?v=' + manifestHash;
loader = loader.replace(/\/modules\/manifest\.json(?:\?v=[^"'\s]+)?/g, manifestUrl);
const loaderHash = crypto.createHash('sha256').update(loader, 'utf8').digest('hex').slice(0, 16);
replaceAsset(loaderAsset, loaderHash);
hashes[loaderAsset] = loaderHash;
const shellHash = crypto.createHash('sha256').update(JSON.stringify({ assets: hashes, manifest: manifestHash, kashiFontAssets: fontAssets })).digest('hex').slice(0, 16);
const shellPaths = [
  '/', '/index.html', '/manifest.webmanifest', '/icons/arya-192.svg', '/icons/arya-512.svg',
  ...pagePaths.map(page => '/' + page),
  '/fonts/vazirmatn.css', '/fonts/sahel.css', '/fonts/shabnam.css', '/fonts/samim.css', '/fonts/gandom.css',
  ...Object.keys(hashes).sort().map(asset => asset + '?v=' + hashes[asset]),
  ...fontAssets,
  manifestUrl
];
worker = worker.replace(/const APP_SHELL = \[[\s\S]*?\];/, 'const APP_SHELL = ' + JSON.stringify(shellPaths, null, 2) + ';');
if (!/const CACHE_NAME = 'arya-shell-v[^']+';/.test(worker)) throw new Error('Could not locate service-worker cache name.');
worker = worker.replace(/const CACHE_NAME = 'arya-shell-v[^']+';/, "const CACHE_NAME = 'arya-shell-v" + shellHash + "';");
const files = [
  [indexPath, html], [workerPath, worker], [loaderPath, loader], [manifestPath, normalizedManifest],
  ...pagePaths.map(page => [path.join(web, page), pages[page]])
];
const stale = files.filter(([file, content]) => fs.readFileSync(file, 'utf8') !== content).map(([file]) => path.relative(root, file));
if (process.argv.includes('--check')) {
  if (stale.length) {
    console.error('Content-hash asset URLs or service-worker cache are out of sync. Run: node IRP-V1/scripts/sync-asset-versions.js');
    console.error(stale.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('Content-hash asset URLs and PWA shell cache are synchronized.');
  }
} else {
  for (const [file, content] of files) fs.writeFileSync(file, content, 'utf8');
  console.log('Synchronized content-hash assets and manifest: ' + files.map(([file]) => path.relative(root, file)).join(', '));
}
