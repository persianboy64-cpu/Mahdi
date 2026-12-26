/* وضعیت: همگام‌سازی نسخه دارایی‌های پوسته و کش از asset-versions.json؛ تغییر بعدی نیازمند تأیید مالک پروژه است. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const web = path.join(root, 'src', 'IRP.Api', 'wwwroot');
const config = JSON.parse(fs.readFileSync(path.join(web, 'asset-versions.json'), 'utf8'));
if (!Number.isInteger(config.shellCacheVersion) || config.shellCacheVersion < 1) throw new Error('Invalid shellCacheVersion.');
if (!config.assets || typeof config.assets !== 'object' || Object.keys(config.assets).length === 0) throw new Error('No versioned app assets are configured.');
const moduleManifest = JSON.parse(fs.readFileSync(path.join(web, 'modules', 'manifest.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(moduleManifest.version || '')) throw new Error('Invalid module manifest version.');
const indexPath = path.join(web, 'index.html');
const workerPath = path.join(web, 'sw.js');
const loaderPath = path.join(web, 'js', 'arya-module-loader.js');
let html = fs.readFileSync(indexPath, 'utf8');
let worker = fs.readFileSync(workerPath, 'utf8');
let loader = fs.readFileSync(loaderPath, 'utf8');
for (const [asset, version] of Object.entries(config.assets)) {
  if (!asset.startsWith('/') || !/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid asset version entry: ' + asset);
  const escaped = asset.replaceAll('.', '\\.').replaceAll('/', '\\/');
  const pattern = new RegExp(escaped + '(?:\\?v=[^"\\s]+)?', 'g');
  const replacement = asset + '?v=' + version;
  const htmlBefore = html, workerBefore = worker;
  html = html.replace(pattern, replacement);
  worker = worker.replace(pattern, replacement);
  if (html === htmlBefore && worker === workerBefore) throw new Error('Configured asset is not referenced by index.html or sw.js: ' + asset);
}
const cacheName = 'arya-shell-v' + config.shellCacheVersion;
worker = worker.replace(/const CACHE_NAME = 'arya-shell-v[0-9]+';/, "const CACHE_NAME = '" + cacheName + "';");
if (!worker.includes("const CACHE_NAME = '" + cacheName + "';")) throw new Error('Could not update Service Worker cache name.');
const manifestPath = '/modules/manifest.json';
const manifestPattern = /\/modules\/manifest\.json(?:\?v=[^"'\s]+)?/g;
const manifestUrl = manifestPath + '?v=' + moduleManifest.version;
html = html.replace(manifestPattern, manifestUrl);
worker = worker.replace(manifestPattern, manifestUrl);
loader = loader.replace(manifestPattern, manifestUrl);
const files = [[indexPath, html], [workerPath, worker], [loaderPath, loader]];
const stale = files.filter(([file, content]) => fs.readFileSync(file, 'utf8') !== content).map(([file]) => path.relative(root, file));
if (process.argv.includes('--check')) {
  if (stale.length) {
    console.error('Versioned assets are out of sync. Run: node IRP-V1/scripts/sync-asset-versions.js');
    console.error(stale.join('\n'));
    process.exitCode = 1;
  } else console.log('Asset versions and PWA shell cache are synchronized.');
} else {
  for (const [file, content] of files) fs.writeFileSync(file, content, 'utf8');
  console.log('Synchronized: ' + files.map(([file]) => path.relative(root, file)).join(', '));
}
