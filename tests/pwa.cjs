/* Prueba de la app instalable: manifiesto, iconos, service worker y modo sin conexión.
   PLAYWRIGHT=/ruta/a/playwright node tests/pwa.cjs */
'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const file = path.join(root, req.url.split('?')[0] === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'text/plain' });
  res.end(fs.readFileSync(file));
});

(async () => {
  if (!process.env.BASE_URL) await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = process.env.BASE_URL || `http://127.0.0.1:${server.address().port}/`;
  const ok = (t) => console.log('ok -', t);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(root, icon.src)), icon.src);
  assert.ok(manifest.icons.some((i) => i.sizes === '192x192') && manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  const version = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/VERSION = '([\d.]+)'/)[1];
  assert.equal(fs.readFileSync(path.join(root, 'js/pwa.js'), 'utf8').match(/VERSION = '([\d.]+)'/)[1], version);
  assert.match(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'), new RegExp(`## ${version.replace(/\./g, '\\.')} `));
  const files = fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/const FILES = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  for (const f of files.filter((x) => x !== './')) assert.ok(fs.existsSync(path.join(root, f)), `falta ${f}`);
  ok(`manifiesto, iconos y lista de archivos coherentes (versión ${version})`);

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller || true);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(() => document.querySelector('link[rel=manifest]').getAttribute('href')), 'manifest.webmanifest');
  assert.match(await page.locator('#status').innerText(), new RegExp(`Versión ${version.replace(/\./g, '\\.')}$`));
  const cached = await page.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).length);
  assert.ok(cached >= 15, `en caché: ${cached}`);
  ok('el service worker se registra y guarda los archivos');

  await page.fill('#new-name', 'Sin conexión');
  await page.getByRole('button', { name: 'Crear proyecto', exact: true }).click();
  await page.fill('#p-problem', 'Funciona sin red');
  await page.waitForTimeout(500);
  await context.setOffline(true);
  await page.reload();
  assert.equal(await page.inputValue('#p-problem'), 'Funciona sin red');
  assert.match(await page.locator('#status').innerText(), /Sin conexión/);
  await page.goto(base + '#/datos');
  await page.getByText('Instalar y proteger tus datos').waitFor();
  await page.getByRole('button', { name: 'Proteger mis datos' }).waitFor();
  ok('sin conexión: la app abre, conserva los datos y avisa');
  await context.setOffline(false);

  await page.goto(base + '#/datos');
  await page.getByText(/Protegido|Sin proteger|no permite/).waitFor();
  ok('estado del almacenamiento visible en Datos');

  assert.deepEqual(errors, []);
  await browser.close();
  if (server.listening) server.close();
  ok('sin errores en consola');
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
