/** Synthetic-only interactive review of the real catalog component. No fixture
 * is copied into website output; all browser requests remain on loopback. */
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createServer } from '../Emerson_Empire/node_modules/vite/dist/node/index.js';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const axe = readFileSync(require.resolve(process.env.AXE_MODULE || 'axe-core/axe.min.js'), 'utf8');
const root = fileURLToPath(new URL('..', import.meta.url));
const evidence = resolve(process.env.COMMERCIAL_CATALOG_EVIDENCE_DIR || 'build-evidence/catalog-browser');
mkdirSync(evidence, { recursive: true });
const offer = (id, ownerBrand, serviceId, price) => ({ id, ownerBrand, serviceId, title: `Synthetic ${ownerBrand} offer`, summary: 'Fictional interactive fixture; no customer offer.', scope: ['One test output'], exclusions: ['No actual sale'], turnaround: null, price, status: 'approved', publication: { previewApproved: true, publicApproved: true, checkoutApproved: false }, contractingEntityKey: null, bundleComponents: [], source: { fileName: 'synthetic.json', sha256: 'a'.repeat(64), recordId: id }, flagship: false });
const fixed = { currency: 'USD', kind: 'fixed', amountMinor: 4900, interval: null, sourceText: 'Synthetic $49' };
const registry = { schemaVersion: 1, registryVersion: 'synthetic-v1', offers: [offer('X-SYN-01', 'HELENA', 'research-communication', fixed), offer('X-SYN-02', 'DARIN', 'operations-sports', { ...fixed, kind: 'quote', amountMinor: null, sourceText: 'Synthetic quote' }), offer('X-SYN-03', 'TEA', 'educational-resources', { ...fixed, kind: 'free', amountMinor: 0, sourceText: 'Synthetic free' })] };
registry.offers.push({ ...registry.offers[0], id: 'X-SYN-04', source: { ...registry.offers[0].source, recordId: 'X-SYN-04' }, canonicalOfferId: 'X-SYN-01', revenueType: 'alias' });
const destination = `/commercial-collateral/synthetic-brochure/1.0.0/${'b'.repeat(64)}.pdf`;
const collateral = [{ id: 'synthetic-brochure', title: 'Synthetic brochure', kind: 'brochure', audience: 'customer', status: 'released', version: '1.0.0', sha256: 'b'.repeat(64), destination, offerIds: ['X-SYN-01'], approval: { version: '1.0.0', sha256: 'b'.repeat(64), destination, offerIds: ['X-SYN-01'], registryVersion: 'synthetic-v1', publicationApproved: true, rightsApproved: true, accessibilityReviewed: true, identityApproved: true } }];
const entry = `import React from 'react';
import {createRoot} from 'react-dom/client';
import Catalog from '/shared/CommercialCatalog.tsx';
import '/shared/public-website.css'; import '/shared/commercial.css';
createRoot(document.getElementById('root')).render(React.createElement(React.Fragment,null,React.createElement('h1',null,'Synthetic catalog review'),React.createElement(Catalog,{registry:${JSON.stringify(registry)},collateral:${JSON.stringify(collateral)}})));
`;
const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Synthetic catalog review</title></head><body><main class="modern-site" id="root"></main><script type="module" src="/synthetic-catalog-entry.jsx"></script></body></html>';
const server = await createServer({ root, configFile: false, resolve: { dedupe: ['react', 'react-dom'] }, esbuild: { jsx: 'automatic' }, optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime'], noDiscovery: true }, server: { host: '127.0.0.1', port: 0, watch: null, hmr: false }, plugins: [{ name: 'synthetic-catalog-only', resolveId(id) { if (id === '/synthetic-catalog-entry.jsx') return '\0synthetic-catalog-entry.jsx'; }, load(id) { if (id === '\0synthetic-catalog-entry.jsx') return entry; }, configureServer(vite) { vite.middlewares.use(async (request, response, next) => { if (request.url?.split('?')[0] !== '/synthetic-catalog-review') return next(); response.setHeader('Content-Type', 'text/html'); response.end(await vite.transformIndexHtml(request.url, html)); }); } }], appType: 'custom' });
const observations = [], failures = [];
let browser;
try {
  await server.listen();
  const address = server.httpServer.address();
  const origin = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    try {
      await page.goto(`${origin}/synthetic-catalog-review`);
      await page.getByRole('status').filter({ hasText: '3 packages match' }).waitFor();
      assert.equal(await page.getByRole('link', { name: 'Discuss this package', exact: true }).count(), 3);
      await page.getByLabel('Provider', { exact: true }).selectOption('DARIN');
      await page.getByRole('status').filter({ hasText: '1 package matches' }).waitFor();
      assert.ok((await page.getByRole('link', { name: 'Discuss this package', exact: true }).getAttribute('href')).includes('offer=X-SYN-02'));
      await page.getByLabel('Pricing', { exact: true }).selectOption('free');
      await page.getByRole('status').filter({ hasText: '0 packages match' }).waitFor();
      await page.getByRole('button', { name: 'Reset filters' }).focus(); await page.keyboard.press('Enter');
      await page.getByRole('status').filter({ hasText: '3 packages match' }).waitFor();
      await page.getByLabel('Service area', { exact: true }).selectOption('educational-resources');
      await page.getByRole('status').filter({ hasText: '1 package matches' }).waitFor();
      assert.equal(await page.getByRole('link', { name: /Read Synthetic brochure/ }).count(), 0);
      await page.getByRole('button', { name: 'Reset filters' }).click();
      assert.equal(await page.getByRole('link', { name: /Read Synthetic brochure/ }).getAttribute('href'), destination);
      assert.equal(await page.locator('input[type=email],input[type=checkbox],form').count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.addScriptTag({ content: axe });
      const audit = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })).violations.map(row => ({ id: row.id, impact: row.impact, nodes: row.nodes.length })));
      assert.deepEqual(audit, []); assert.deepEqual(errors, []);
      await page.screenshot({ path: resolve(evidence, `synthetic-catalog-${width}.png`), fullPage: true });
      observations.push({ width, pass: true, filters: 'provider/service/pricing/reset', aliasesDeduplicated: true, externalRequestsAllowed: false, axeViolations: 0 });
    } catch (error) { failures.push({ width, error: error.message, pageErrors: errors }); }
    finally { await context.close(); }
  }
} finally { await browser?.close(); await server.close(); }
const files = ['shared/CommercialCatalog.tsx', 'shared/commercial-sales.mjs', 'shared/commercial-attribution.ts', 'shared/commercial.css'];
const report = { date: '2026-12-12', scope: 'Real interactive components with fictional local catalog fixtures; not a public release or provider test', revision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), dirty: Boolean(execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim()), sourceHashes: Object.fromEntries(files.map(path => [path, createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex')])), observations, failures, pass: failures.length === 0 && observations.length === 3 };
writeFileSync(resolve(evidence, 'catalog-browser-results.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report)); if (!report.pass) process.exitCode = 1;
