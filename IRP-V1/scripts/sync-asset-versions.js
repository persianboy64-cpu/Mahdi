/* وضعیت مرحله A: URL دارایی‌ها و نسخه کش پوسته از SHA-256 محتوای واقعی در زمان build تولید می‌شوند؛ تغییرات دستی نسخه‌ها دیگر لازم نیست. */
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const web = path.join(root, 'src', 'IRP.Api', 'wwwroot');
const config = JSON.parse(fs.readFileSync(path.join(web, 'asset-versions.json'), 'utf8'));
if (!config.assets || typeof config.assets !== 'object' || Object.keys(config.assets).length === 0) {
  throw new Error('No assets are configured for content-hash versioning.');
}
const indexPath = path.join(web, 'index.html');
const workerPath = path.join(web, 'sw.js');
const manifestPath = path.join(web, 'modules', 'manifest.json');
let html = fs.readFileSync(indexPath, 'utf8');
let worker = fs.readFileSync(workerPath, 'utf8');
let moduleManifestText = fs.readFileSync(manifestPath, 'utf8');
const moduleManifest = JSON.parse(moduleManifestText);
if (!/^\\d+\\.\\d+\\.\\d+$/.test(moduleManifest.version || '')) {
  throw new Error('Invalid module manifest version.');
}
const hashes = {};
for (const asset of Object.keys(config.assets).sort()) {
  if (!asset.startsWith('/') || asset.includes('..')) throw new Error('Invalid asset path: ' + asset);
  const localPath = path.join(web, asset.slice(1).split('/').join(path.sep));
  if (!fs.existsSync(localPath) || !fs.statSync(localPath).isFile()) throw new Error('Configured asset does not exist: ' + asset);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(localPath)).digest('hex').slice(0, 16);
  const escaped = asset.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(escaped + '(?:\\\\?v=[^"\\'\\s,]+)?', 'g');
  const replacement = asset + '?v=' + hash;
  let found = false;
  if (html.includes(asset)) { html = html.replace(pattern, replacement); found = true; }
  if (worker.includes(asset)) { worker = worker.replace(pattern, replacement); found = true; }
  if (moduleManifestText.includes(asset)) { moduleManifestText = moduleManifestText.replace(pattern, replacement); found = true; }
  if (!found) throw new Error('Configured asset is not referenced by index.html, sw.js or modules/manifest.json: ' + asset);
  hashes[asset] = hash;
}
JSON.parse(moduleManifestText);
const shellHash = crypto.createHash('sha256').update(JSON.stringify(hashes)).digest('hex').slice(0, 16);
const shellPaths = [
  '/', '/index.html', '/manifest.webmanifest', '/icons/arya-192.svg', '/icons/arya-512.svg',
  '/chart-builder.html', '/fonts/vazirmatn.css', '/fonts/sahel.css', '/fonts/shabnam.css',
  '/fonts/samim.css', '/fonts/gandom.css',
  ...Object.keys(hashes).sort().map(asset => asset + '?v=' + hashes[asset]),
  '/modules/manifest.json'
];
worker = worker.replace(/const APP_SHELL = \\[\\s\\S]*?\\];/, 'const APP_SHELL = ' + JSON.stringify(shellPaths, null, 2) + ';');
if (!/const CACHE_NAME = 'arya-shell-[^']+';/.test(worker)) throw new Error('Could not locate service-worker cache name.');
worker = worker.replace(/const CACHE_NAME = 'arya-shell-[^']+';/, "const CACHE_NAME = 'arya-shell-" + shellHash + "';");
fs.writeFileSync(indexPath, html, 'utf8');
fs.writeFileSync(workerPath, worker, 'utf8');
fs.writeFileSync(manifestPath, JSON.stringify(JSON.parse(moduleManifestText), null, 2) + '\\n', 'utf8');
process.stdout.write('Asset content hashes synchronized: ' + Object.keys(hashes).length + '; shell cache: arya-shell-' + shellHash + '\\n');
