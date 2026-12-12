/** Local public-component regression for React's development StrictMode replay.
 * Uses existing Playwright/Chrome. External requests are blocked and no files are delivered.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from '../EPDG-Landing-Page/node_modules/vite/dist/node/index.js';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const evidence = resolve(root, process.env.RESOURCE_EVIDENCE_DIR || 'build-evidence/resource-access-development');
mkdirSync(evidence, { recursive: true });
const server = await createServer({ root: resolve(root, 'EPDG-Landing-Page'), mode: 'development', server: { host: '127.0.0.1', port: 0 }, define: { 'process.env.NODE_ENV': JSON.stringify('development') } });
let browser;
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : { channel: 'chrome' }) });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  const received = [];
  await context.route('**/.netlify/functions/commercial-products', route => { received.push(route.request().postDataJSON()); return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'Synthetic unavailable capability' }) }); });
  const page = await context.newPage();
  const token = 's'.repeat(43);
  await page.goto(base + `/resource-marketplace#token=${token}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => location.hash === '');
  await page.getByRole('button', { name: 'Check resource access', exact: true }).waitFor();
  assert.equal(received.length, 0, 'Development effect replay cannot make a request');
  assert.equal(await page.evaluate(value => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, html: document.documentElement.outerHTML }).includes(value), token), false);
  await page.getByRole('button', { name: 'Check resource access', exact: true }).click();
  await page.getByText(/Access could not be confirmed/).waitFor();
  assert.deepEqual(received, [{ action: 'claim', token }]);
  await page.goto(base + '/resource-marketplace#token=invalid', { waitUntil: 'networkidle' });
  await page.getByText(/This access link is incomplete/).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Check resource access', exact: true }).count(), 0);
  assert.equal(received.length, 1);
  await page.goto(base + '/resource-marketplace', { waitUntil: 'networkidle' });
  assert.equal(await page.locator('#resource-access').count(), 0);
  writeFileSync(resolve(evidence, 'development-strictmode-results.json'), JSON.stringify({ observedAt: new Date().toISOString(), result: 'PASS', mode: 'React development StrictMode using actual EPDG main.tsx', cases: ['Valid capability survives effect replay; no automatic POST', 'Explicit action sends one mocked claim; failure is truthful', 'Invalid fragment yields guidance without action', 'Absent capability shows no access panel'], integration: 'MOCKED expired capability response; no downloads, payment or private storage' }, null, 2) + '\n');
  console.log('PASS: four React development StrictMode resource-access cases');
  await context.close();
} finally { if (browser) await browser.close(); await server.close(); }
