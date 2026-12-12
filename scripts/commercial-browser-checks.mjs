/**
 * Browser acceptance for the built public commercial pages.
 * No live submissions: localhost only; functional intake/booking responses are mocked.
 * Run after npm run check:public, with PLAYWRIGHT_MODULE and AXE_MODULE pointing to
 * existing installations when they are not on the normal Node resolution path.
 * CHROME_EXECUTABLE may select an existing Chrome installation.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createCommercialHandler } from '../shared/commercial-server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const axePath = require.resolve(process.env.AXE_MODULE || 'axe-core/axe.min.js');
const axeSource = readFileSync(axePath, 'utf8');
const root = fileURLToPath(new URL('..', import.meta.url));
const evidence = resolve(root, process.env.COMMERCIAL_EVIDENCE_DIR || 'build-evidence/commercial-browser');
mkdirSync(evidence, { recursive: true });
const sites = [
  { entity: 'TEE', app: 'Emerson_Empire' },
  { entity: 'TEA', app: 'Agency_LandingPage' },
  { entity: 'EPDG', app: 'EPDG-Landing-Page' },
];
const commercialPaths = [
  '/professional-services', '/professionals/helena-emerson', '/professionals/darin-james',
  '/research-communication', '/operations-sports', '/institutional-training', '/educational-resources',
  '/partnership-inquiry', '/sponsorship-inquiry', '/resource-marketplace',
  '/commercial-inquiry', '/newsletter', '/consultation', '/commercial-privacy', '/connect',
  '/newsletter-confirm', '/newsletter-preferences',
];
const observations = [];
const failures = [];
const assetHashes = {};
const servers = [];
const endpoint = '/.netlify/functions/commercial-intake';
const campaignStorage = 'emerson-commercial-campaign';
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.txt': 'text/plain' };
function staticHeaders(directory) {
  const headersFile = resolve(directory, '_headers');
  if (!existsSync(headersFile)) return {};
  const block = readFileSync(headersFile, 'utf8').replaceAll('\r\n', '\n').match(/^\/\*\n((?:[ \t]+[^\n]+\n?)+)/m)?.[1] || '';
  return Object.fromEntries(block.trim().split('\n').filter(Boolean).map(line => {
    const split = line.indexOf(':'); return [line.slice(0, split).trim(), line.slice(split + 1).trim()];
  }));
}
async function serve(site) {
  const directory = resolve(root, site.app, 'dist');
  assert.ok(existsSync(resolve(directory, 'professional-services/index.html')), `${site.app}: build new commercial routes first`);
  const headers = staticHeaders(directory);
  assetHashes[site.entity] = createHash('sha256').update(readFileSync(resolve(directory, 'index.html'))).digest('hex');
  const handler = createCommercialHandler(site.entity, { env: () => undefined });
  const server = createServer(async (request, response) => {
    try {
      const origin = `http://127.0.0.1:${server.address().port}`;
      const pathname = decodeURIComponent(new URL(request.url, origin).pathname);
      if (pathname === endpoint) {
        // This is the real fail-closed configuration, with no credentials or destination.
        const result = await handler(new Request(origin + pathname), { deploy: { context: 'deploy-preview' }, ip: '127.0.0.1' });
        response.writeHead(result.status, Object.fromEntries(result.headers)); response.end(await result.text()); return;
      }
      let path = resolve(directory, '.' + pathname);
      if (path !== directory && !path.startsWith(directory + sep)) { response.writeHead(400); response.end(); return; }
      if (existsSync(path) && statSync(path).isDirectory()) path = resolve(path, 'index.html');
      if (!existsSync(path) && !extname(path)) path = resolve(path, 'index.html');
      if (!existsSync(path)) { response.writeHead(404); response.end('Not found'); return; }
      response.writeHead(200, { ...headers, 'Content-Type': contentTypes[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      response.end(readFileSync(path));
    } catch { response.writeHead(500); response.end('Local test server error'); }
  });
  await new Promise(resolveReady => server.listen(0, '127.0.0.1', resolveReady));
  servers.push(server);
  return { ...site, base: `http://127.0.0.1:${server.address().port}` };
}
async function check(name, action) {
  try { const details = await action(); observations.push({ name, status: 'PASS', ...details }); console.log(`PASS ${name}`); }
  catch (error) { failures.push({ name, error: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
let browser;
async function contextFor(base, viewport = { width: 1440, height: 1000 }, privacySignal) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    // Public provider navigation is inspected or fulfilled by a test mock, never contacted.
    return url.origin === base || url.protocol === 'data:' ? route.continue() : route.abort();
  });
  await context.addInitScript(signal => {
    window.__commercialEvents = [];
    window.addEventListener('emerson:conversion', event => window.__commercialEvents.push(event.detail));
    if (signal) Object.defineProperty(navigator, signal === 'gpc' ? 'globalPrivacyControl' : 'doNotTrack', { value: signal === 'gpc' ? true : '1', configurable: true });
  }, privacySignal);
  return context;
}
async function visit(page, url) {
  const response = await page.goto(url, { waitUntil: 'networkidle' });
  assert.equal(response.status(), 200, `Page response: ${url}`);
  assert.equal(await page.locator('main').count(), 1, 'Exactly one main landmark');
  assert.equal(await page.locator('h1').count(), 1, 'Exactly one page H1');
}
async function assertNoOverflow(page) {
  const widths = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
  assert.ok(widths.content <= widths.viewport + 1, `Horizontal overflow: ${widths.content} > ${widths.viewport}`);
}
async function axe(page) {
  await page.evaluate(axeSource);
  const result = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  const issues = result.violations.map(issue => ({ id: issue.id, impact: issue.impact, targets: issue.nodes.map(node => node.target) }));
  assert.deepEqual(issues, [], 'WCAG A/AA automated violations');
  return { checks: result.passes.length, incomplete: result.incomplete.map(item => item.id) };
}
function configuration(extra = {}) {
  return { available: true, sandbox: true, privacyVersion: '2026-12-commercial-v1', challenge: 'mock-ui-only', bookings: {}, ...extra };
}
async function mockIntake(page, config = configuration(), statuses = [200]) {
  const received = [];
  await page.route('**' + endpoint, async route => {
    if (route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(config) });
    received.push(route.request().postDataJSON());
    const status = statuses[Math.min(received.length - 1, statuses.length - 1)];
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(status === 200 ? { ok: true, reference: 'browser-mock-only', sandbox: config.sandbox } : { error: 'Synthetic upstream failure' }) });
  });
  return received;
}
async function chooseMeasurement(page, allow) {
  const summary = page.getByText('Privacy and measurement preferences', { exact: true });
  if (await summary.count() && !await summary.evaluate(element => element.parentElement.open)) await summary.click();
  await page.getByRole('button', { name: allow ? 'Allow campaign measurement' : 'Keep measurement off', exact: true }).click();
}
async function fillInquiry(page) {
  await page.locator('[name="name"]').fill('Synthetic Browser Check');
  await page.locator('[name="email"]').fill('browser-check@example.invalid');
  await page.locator('[name="organization"]').fill('Synthetic Test Organization');
  await page.locator('[name="message"]').fill('Synthetic browser check of an accessible institutional workshop inquiry.');
  await page.locator('[name="contactConsent"]').check();
}
try {
  const running = [];
  for (const site of sites) running.push(await serve(site));
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : { channel: 'chrome' }) });
  for (const site of running) {
    for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
      const label = viewport.width === 390 ? 'mobile' : 'desktop';
      const context = await contextFor(site.base, viewport);
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      const internalLinks = new Set();
      for (const path of commercialPaths) await check(`${site.entity} ${label} ${path}`, async () => {
        await visit(page, site.base + path);
        await assertNoOverflow(page);
        assert.ok(await page.locator('meta[name="description"]').getAttribute('content'));
        assert.ok(await page.locator('link[rel="canonical"]').getAttribute('href'));
        assert.ok(await page.locator('meta[property="og:title"]').getAttribute('content'));
        assert.ok(await page.locator('meta[property="og:image"]').getAttribute('content'));
        assert.equal(await page.locator('input[type="file"]').count(), 0, 'Commercial pages must not solicit sensitive uploads');
        for (const href of await page.locator('a[href]').evaluateAll(links => links.map(link => link.getAttribute('href')))) {
          if (href.startsWith('/') && !href.startsWith('//')) internalLinks.add(href.split('#')[0].split('?')[0] || '/');
        }
        await axe(page);
        if (['/professional-services', '/commercial-inquiry', '/professionals/darin-james'].includes(path)) {
          await page.screenshot({ path: resolve(evidence, `${site.entity}-${label}-${path.split('/').at(-1)}.png`), fullPage: true });
        }
        assert.deepEqual(pageErrors, [], 'Unhandled browser errors');
      });
      await check(`${site.entity} ${label} navigation and keyboard`, async () => {
        await visit(page, site.base + '/professional-services');
        await page.keyboard.press('Tab');
        assert.match(await page.evaluate(() => document.activeElement.textContent), /Skip to main content/);
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'main-content');
        if (label === 'mobile') {
          const menu = page.getByRole('button', { name: /^Menu/ });
          await menu.click();
          assert.equal(await page.getByRole('button', { name: /^Close/ }).getAttribute('aria-expanded'), 'true');
          await page.locator('#modern-navigation a').first().focus();
          await page.keyboard.press('Escape');
          assert.equal(await menu.getAttribute('aria-expanded'), 'false');
          assert.equal(await menu.evaluate(element => element === document.activeElement), true);
        }
      });
      await check(`${site.entity} ${label} existing class registration`, async () => {
        await visit(page, site.base + '/classes');
        assert.equal(await page.locator('.pw-class-card').count(), 21);
        assert.equal(await page.locator('.pw-class-card a[href*="eventbrite.com"]').count(), 21);
        assert.ok(await page.locator('a[href="https://forms.gle/fWm9gHownQeorkNn7"]').count() >= 14);
        await page.getByLabel('Search classes').fill('zzzx-no-results');
        await page.waitForFunction(() => document.querySelectorAll('.pw-class-card').length === 0);
        await page.getByRole('button', { name: 'Reset filters', exact: true }).click();
        await page.waitForFunction(() => document.querySelectorAll('.pw-class-card').length === 21);
        await page.getByLabel(/^Weekday/).selectOption('Monday');
        await page.waitForFunction(() => document.querySelectorAll('.pw-class-card').length === 3);
        await assertNoOverflow(page);
      });
      await check(`${site.entity} ${label} disabled intake and booking`, async () => {
        for (const path of ['/commercial-inquiry', '/newsletter']) {
          await visit(page, site.base + path);
          await page.getByText(/not available yet\. For a conversation/).waitFor();
          assert.equal(await page.locator('.commercial-form button[type="submit"]').isEnabled(), false);
        }
        await visit(page, site.base + '/consultation');
        assert.equal(await page.getByText('A team member will help arrange a suitable time.', { exact: true }).count(), 4);
        assert.equal(await page.getByText('Instructor capacity is pending. You can request a planning conversation; no training time is reserved.', { exact: true }).count(), 1);
        assert.equal(await page.getByRole('link', { name: 'Request a consultation', exact: true }).count(), 5);
      });
      if (label === 'desktop') await check(`${site.entity} verified social brand destinations`, async () => {
        await visit(page, site.base + '/connect');
        const links = await page.locator('#social-profiles a[data-social-brand]').evaluateAll(elements => elements.map(element => ({
          brand: element.getAttribute('data-social-brand'), platform: element.getAttribute('data-social-platform'),
          href: element.getAttribute('href'), rel: element.getAttribute('rel'), policy: element.getAttribute('referrerpolicy'),
        })));
        const expected = [
          'TEE|linkedin|https://www.linkedin.com/company/the-emerson-empire/',
          'TEE|facebook|https://www.facebook.com/profile.php?id=61589315787826',
          'TEE|instagram|https://www.instagram.com/theemersonempire/',
          'TEA|facebook|https://www.facebook.com/profile.php?id=61589410794050',
          'TEA|instagram|https://www.instagram.com/theemersonagency/',
          'EPDG|facebook|https://www.facebook.com/profile.php?id=61589402754217',
        ];
        assert.deepEqual(links.map(link => `${link.brand}|${link.platform}|${link.href}`).sort(), expected.sort());
        for (const link of links) {
          const url = new URL(link.href);
          assert.equal(url.protocol, 'https:');
          assert.equal(link.rel, 'external noreferrer');
          assert.equal(link.policy, 'no-referrer');
          assert.equal(url.hash, '');
          if (link.platform === 'facebook') {
            assert.equal(url.pathname, '/profile.php');
            assert.deepEqual([...url.searchParams.keys()], ['id']);
            assert.match(url.search, /^\?id=\d+$/);
          } else assert.equal(url.search, '');
        }
        for (const name of ['Lyric Helena Emerson social profiles', 'Darin James social profiles']) {
          assert.equal(await page.getByRole('list', { name, exact: true }).getByRole('link').count(), 0, 'Unconfirmed personal accounts must not be guessed');
        }
        return { approvedSocialLinks: 6, verifiedCompanyFacebookPages: 3, externalRequests: 'Blocked; link destinations inspected only' };
      });
      if (label === 'desktop') await check(`${site.entity} commercial internal links`, async () => {
        for (const path of internalLinks) {
          const response = await page.request.get(site.base + path);
          assert.equal(response.status(), 200, `Broken local link ${path}`);
        }
        return { checked: internalLinks.size };
      });
      await context.close();
    }
    await check(`${site.entity} 320px reflow`, async () => {
      const context = await contextFor(site.base, { width: 320, height: 800 });
      try {
        const page = await context.newPage();
        for (const path of ['/professional-services', '/commercial-inquiry', '/professionals/helena-emerson', '/operations-sports', '/consultation']) {
          await visit(page, site.base + path);
          await assertNoOverflow(page);
        }
        return { width: 320, routes: 5 };
      } finally { await context.close(); }
    });
    await check(`${site.entity} mocked inquiry validation, consent and receipt`, async () => {
      const context = await contextFor(site.base);
      try {
        const page = await context.newPage();
        const received = await mockIntake(page);
        await visit(page, site.base + '/commercial-inquiry?service=operations-sports&utm_source=qa');
        const submit = page.getByRole('button', { name: 'Send inquiry', exact: true });
        await submit.click();
        assert.equal(received.length, 0, 'Empty form must not submit');
        await fillInquiry(page);
        await page.locator('[name="email"]').fill('invalid-email');
        await submit.click();
        assert.equal(received.length, 0, 'Invalid email must not submit');
        await page.locator('[name="email"]').fill('browser-check@example.invalid');
        await submit.click();
        await page.getByText(/Sandbox test received/).waitFor();
        assert.equal(received.length, 1);
        assert.equal(received[0].brand, site.entity);
        assert.equal(received[0].service, 'operations-sports');
        assert.equal(received[0].newsletterConsent, false);
        assert.deepEqual(received[0].attribution, {});
        assert.deepEqual(await page.evaluate(() => window.__commercialEvents), []);
        await page.waitForFunction(() => document.activeElement === document.querySelector('.commercial-status'));
        return { integration: 'MOCKED; no CRM request or email sent' };
      } finally { await context.close(); }
    });
  }
  const first = running[0];
  for (const site of running) await check(`${site.entity} planning directory and independent newsletter consent`, async () => {
    const context = await contextFor(site.base, { width: 390, height: 844 });
    try {
      const page = await context.newPage(); const received = await mockIntake(page);
      await visit(page, site.base + '/resource-marketplace#resource-directory');
      await page.getByText(/No provider listings or affiliate links are active in this directory/).waitFor();
      assert.equal(await page.locator('#resource-directory a[href^="https:"]').count(), 0);
      assert.equal(await page.locator('#resource-membership [data-membership-status="concept-only"]').count(), 1);
      assert.equal(await page.locator('#resource-membership input, #resource-membership button, #resource-membership form').count(), 0);
      assert.equal(await page.locator('#resource-directory a[href="/resources"]').count(), 1);
      await assertNoOverflow(page); await axe(page);
      await page.screenshot({ path: resolve(evidence, `${site.entity}-mobile-resource-planning.png`), fullPage: true });
      await page.locator('#resource-membership').getByRole('link', { name: 'Request optional newsletter updates', exact: true }).click();
      await page.getByRole('heading', { name: 'Ideas and resources, with your permission.', exact: true }).waitFor();
      await page.locator('[name="email"]').fill('synthetic-resource-reader@example.invalid');
      await page.getByRole('button', { name: 'Request newsletter updates', exact: true }).click();
      assert.equal(received.length, 0, 'Resource interest never implies newsletter consent');
      await page.locator('[name="newsletterConsent"]').check();
      await page.getByText('Choose newsletter brands and topics', { exact: true }).click();
      await page.locator(`[name="newsletterBrand"][value="${site.entity}"]`).check();
      await page.locator('[name="newsletterTopic"][value="digital-resources"]').check();
      await page.getByRole('button', { name: 'Request newsletter updates', exact: true }).click();
      await page.getByText(/Sandbox test received/).waitFor();
      assert.equal(received.length, 1);
      assert.equal(received[0].kind, 'newsletter');
      assert.equal(received[0].newsletterConsent, true);
      assert.equal(received[0].contactConsent, false);
      assert.deepEqual(received[0].preferences, { brands: [site.entity], topics: ['digital-resources'] });
      return { publicProviderListings: 0, membership: 'Concept only', newsletter: 'MOCKED explicit consent; no subscription activated' };
    } finally { await context.close(); }
  });
  for (const width of [1440,390,320]) for (const path of ['/tax-preparation','/services-pricing']) await check(`TEA education guard ${path} at ${width}px`, async()=>{
    const site=running.find(item=>item.entity==='TEA');const context=await contextFor(site.base,{width,height:1000});
    try {const page=await context.newPage();await visit(page,site.base+path);await assertNoOverflow(page);await axe(page);
      const body=await page.locator('main').innerText();assert.doesNotMatch(body,/arranging paid preparation|published planning estimates|Ask about tax preparation/i);
      assert.equal(await page.locator('main a[href*="The_Emerson_Agency_Customer_Service_and_Pricing_Guide.pdf"]').count(),0);
      assert.ok(await page.locator('main a[href="https://www.irs.gov/e-file-do-your-taxes-for-free"]').count());
      if(path==='/tax-preparation')assert.match(body,/Paid tax preparation is not offered through this website/);
      else {assert.ok(await page.locator('main a[href="/classes"]').count());assert.match(body,/fee waivers/);}
      await page.screenshot({path:resolve(evidence,`TEA-${width}-${path.slice(1)}.png`),fullPage:true});
    }finally{await context.close();}
  });
  for (const width of [1440, 390, 320]) await check(`EPDG canonical institutional planning at ${width}px`, async () => {
    const site = running.find(item => item.entity === 'EPDG');
    const context = await contextFor(site.base, { width, height: 1000 });
    try {
      const page = await context.newPage();
      await visit(page, site.base + '/professional-training?utm_source=synthetic&utm_campaign=institutional-planning');
      assert.equal(await page.locator('[data-instructor-capacity="unconfirmed"]').count(), 1);
      assert.equal(await page.locator('[data-offer-id]').count(), 0, 'Draft institutional services must remain withheld');
      await page.getByText(/21 weekly classes totaling 31.5 teaching hours/).waitFor();
      await assertNoOverflow(page); await axe(page);
      await page.screenshot({ path: resolve(evidence, `EPDG-${width}-professional-training.png`), fullPage: true });
      await chooseMeasurement(page, true);
      await page.reload({ waitUntil: 'networkidle' });
      assert.ok((await page.evaluate(() => window.__commercialEvents)).some(item => item.event === 'service_view' && item.service === 'institutional-training'));
      await page.getByRole('link', { name: 'Start an institutional planning inquiry', exact: true }).click();
      await page.waitForURL('**/commercial-inquiry?service=institutional-training');
      assert.equal(await page.locator('[name="service"]').inputValue(), 'institutional-training');
      assert.equal((await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)), campaignStorage)).landing_path, '/professional-training');
      return { capacity: 'Unconfirmed; planning only', draftCards: 0 };
    } finally { await context.close(); }
  });
  for (const site of running) await check(`${site.entity} resource capability explicit claim and authorized download (mocked)`, async () => {
    const context = await contextFor(site.base, { width: 390, height: 844 });
    try {
      const page = await context.newPage(); const received = []; const downloads = [];
      const claimToken = 'c'.repeat(43), downloadToken = 'd'.repeat(43);
      page.on('download', item => downloads.push(item));
      await page.route('**/.netlify/functions/commercial-products', async route => {
        const body = route.request().postDataJSON(); received.push(body);
        assert.equal(route.request().method(), 'POST');
        assert.ok(!route.request().url().includes(claimToken) && !route.request().url().includes(downloadToken));
        if (body.action === 'claim') return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify({ ok: true, status: 'ready', downloads: [{ productId: 'SYNTHETIC-PDF', version: '1.0.0', title: 'Synthetic authorized resource', token: downloadToken, expiresAt: '2099-01-01T00:00:00.000Z' }] }) });
        return route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'Content-Disposition': 'attachment; filename="synthetic-resource.pdf"', 'Cache-Control': 'no-store' }, body: '%PDF-1.7\nSynthetic browser fixture only.' });
      });
      await visit(page, site.base + `/resource-marketplace#token=${claimToken}`);
      await page.waitForFunction(() => location.hash === '');
      assert.equal(received.length, 0); assert.equal(downloads.length, 0);
      await assertNoOverflow(page); await axe(page);
      await page.getByRole('button', { name: 'Check resource access', exact: true }).click();
      await page.getByText(/Access was verified for the resources below/).waitFor();
      assert.deepEqual(received[0], { action: 'claim', token: claimToken });
      assert.equal(downloads.length, 0, 'Claim alone cannot download a file');
      await assertNoOverflow(page); await axe(page);
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: /^Download resource.*Synthetic authorized resource$/ }).click(),
      ]);
      assert.equal(download.suggestedFilename(), 'synthetic-resource.pdf');
      await page.getByText(/authorized resource was delivered to your browser/).waitFor();
      assert.deepEqual(received[1], { action: 'download', token: downloadToken, productId: 'SYNTHETIC-PDF', version: '1.0.0' });
      assert.equal(await page.evaluate(tokens => tokens.some(value => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, events: window.__commercialEvents, html: document.documentElement.outerHTML }).includes(value)), [claimToken, downloadToken]), false);
      await page.screenshot({ path: resolve(evidence, `${site.entity}-mobile-resource-access-synthetic.png`), fullPage: true });
      return { integration: 'MOCKED; fictional PDF only; no real purchase, entitlement or private asset', explicitActions: 2 };
    } finally { await context.close(); }
  });
  await check('Resource access failures never claim delivery or expose download controls', async () => {
    const context = await contextFor(first.base, { width: 320, height: 844 });
    try {
      const page = await context.newPage(); let downloads = 0;
      page.on('download', () => downloads++);
      await page.route('**/.netlify/functions/commercial-products', route => route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'Synthetic expired or revoked access' }) }));
      await visit(page, first.base + `/resource-marketplace#token=${'x'.repeat(43)}`);
      await page.getByRole('button', { name: 'Check resource access', exact: true }).click();
      await page.getByText(/Access could not be confirmed/).waitFor();
      assert.equal(await page.getByRole('button', { name: /^Download resource/ }).count(), 0);
      assert.equal(downloads, 0); await assertNoOverflow(page); await axe(page);
      return { integration: 'MOCKED; expired/revoked response never delivers a resource' };
    } finally { await context.close(); }
  });
  await check('Mocked five manual consultation requests preserve time zone without booking', async () => {
    const context = await contextFor(first.base, { width: 390, height: 844 });
    try {
      const page = await context.newPage(); const received = await mockIntake(page);
      for (const type of ['helena', 'darin', 'partnership', 'training', 'general']) {
        await visit(page, first.base + `/commercial-inquiry?service=general&consultation=${type}`);
        await fillInquiry(page);
        await page.locator('[name="timeZone"]').fill('America/New_York');
        await page.locator('[name="preferredWindow"]').fill('Synthetic test: Tuesday morning');
        await assertNoOverflow(page); await axe(page);
        await page.getByRole('button', { name: 'Request a consultation', exact: true }).click();
        await page.getByText(/Sandbox test received/).waitFor();
        assert.equal(received.at(-1).kind, 'consultation');
        assert.deepEqual(received.at(-1).consultation, { type, timeZone: 'America/New_York', preferredWindow: 'Synthetic test: Tuesday morning' });
      }
      return { integration: 'MOCKED; five requests, no calendars or invitations' };
    } finally { await context.close(); }
  });
  await check('Newsletter capability fragments are stripped and require an explicit action', async () => {
    const context = await contextFor(first.base, { width: 390, height: 844 });
    try {
      const page = await context.newPage(); const received = [];
      await page.route('**/.netlify/functions/commercial-newsletter', async route => {
        received.push(route.request().postDataJSON());
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, status: received.at(-1).action === 'confirm' ? 'confirmed' : 'unsubscribed', sandbox: true }) });
      });
      const token = 'x'.repeat(43);
      await visit(page, first.base + `/newsletter-confirm#token=${token}`);
      await page.waitForFunction(() => location.hash === '');
      assert.equal(received.length, 0, 'Opening a confirmation link cannot subscribe');
      await axe(page); await assertNoOverflow(page);
      await page.getByRole('button', { name: 'Confirm newsletter request', exact: true }).click();
      await page.getByText(/Sandbox test only/).waitFor();
      assert.deepEqual(received[0], { action: 'confirm', token });
      await visit(page, first.base + `/newsletter-preferences#token=${token}`);
      await page.waitForFunction(() => location.hash === '');
      assert.equal(received.length, 1, 'Opening preferences cannot withdraw or change topics');
      await axe(page); await assertNoOverflow(page);
      await page.getByRole('button', { name: 'Save my choice', exact: true }).click();
      await page.getByText(/Newsletter updates are now turned off/).waitFor();
      assert.deepEqual(received[1], { action: 'unsubscribe', token });
      assert.equal(await page.evaluate(value => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, events: window.__commercialEvents }).includes(value), token), false);
      return { integration: 'MOCKED; capability never stored or measured' };
    } finally { await context.close(); }
  });
  await check('Mocked retry preserves input and idempotency; consented UTM excludes PII', async () => {
    const context = await contextFor(first.base);
    try {
      const page = await context.newPage();
      const received = await mockIntake(page, configuration(), [502, 200]);
      await visit(page, first.base + '/commercial-inquiry?utm_source=qa&utm_medium=preview&utm_campaign=emerson_2027&utm_term=person%40example.invalid');
      await chooseMeasurement(page, true);
      await fillInquiry(page);
      await page.getByRole('button', { name: 'Send inquiry', exact: true }).click();
      await page.getByText(/We could not confirm receipt/).waitFor();
      assert.equal(await page.locator('[name="email"]').inputValue(), 'browser-check@example.invalid');
      await page.getByRole('button', { name: 'Send inquiry', exact: true }).click();
      await page.getByText(/Sandbox test received/).waitFor();
      assert.equal(received.length, 2);
      assert.equal(received[0].idempotencyKey, received[1].idempotencyKey);
      assert.deepEqual(received[1].attribution, { utm_source: 'qa', utm_medium: 'preview', utm_campaign: 'emerson_2027', landing_path: '/commercial-inquiry' });
      const events = await page.evaluate(() => window.__commercialEvents);
      assert.equal(events.length, 1);
      assert.equal(events[0].event, 'inquiry_success');
      assert.ok(!/example\.invalid|Synthetic|email|message|organization|idempotencyKey/.test(JSON.stringify(events)));
      await chooseMeasurement(page, false);
      assert.equal(await page.evaluate(key => sessionStorage.getItem(key), campaignStorage), null);
      return { integration: 'MOCKED', statuses: [502, 200] };
    } finally { await context.close(); }
  });
  for (const signal of ['gpc', 'dnt']) await check(`${signal.toUpperCase()} overrides measurement opt-in`, async () => {
    const context = await contextFor(first.base, undefined, signal);
    try {
      const page = await context.newPage();
      const received = await mockIntake(page);
      await visit(page, first.base + '/commercial-inquiry?utm_source=qa');
      await chooseMeasurement(page, true);
      await fillInquiry(page);
      await page.getByRole('button', { name: 'Send inquiry', exact: true }).click();
      await page.getByText(/Sandbox test received/).waitFor();
      assert.deepEqual(received[0].attribution, {});
      assert.deepEqual(await page.evaluate(() => window.__commercialEvents), []);
    } finally { await context.close(); }
  });
  await check('Mocked newsletter consent remains a pending request', async () => {
    const context = await contextFor(first.base);
    try {
      const page = await context.newPage();
      const received = await mockIntake(page, configuration({ sandbox: false }));
      await visit(page, first.base + '/newsletter');
      await page.locator('[name="email"]').fill('newsletter-check@example.invalid');
      await page.getByRole('button', { name: 'Request newsletter updates', exact: true }).click();
      assert.equal(received.length, 0, 'Separate newsletter consent is required');
      await page.locator('[name="newsletterConsent"]').check();
      await page.getByRole('button', { name: 'Request newsletter updates', exact: true }).click();
      await page.getByText(/pending confirmation\. You are not subscribed yet/).waitFor();
      assert.equal(received[0].kind, 'newsletter');
      assert.equal(received[0].newsletterConsent, true);
      assert.equal(received[0].contactConsent, false);
      return { integration: 'MOCKED; no subscription activated' };
    } finally { await context.close(); }
  });
  await check('Mocked booking destination has no personal data or campaign query', async () => {
    const context = await contextFor(first.base);
    try {
      const page = await context.newPage();
      const destination = 'https://calendly.com/emerson-browser-fixture/consultation';
      await mockIntake(page, configuration({ bookings: { helena: destination, training: 'https://calendly.com/emerson-browser-fixture/paused-training' } }));
      await visit(page, first.base + '/consultation?utm_source=qa');
      const link = page.getByRole('link', { name: 'Choose a consultation time', exact: true });
      assert.equal(await link.getAttribute('href'), destination);
      assert.equal(await link.getAttribute('rel'), 'noreferrer');
      assert.equal(await page.locator('a[href*="paused-training"]').count(), 0, 'Institutional scheduling remains paused even if a stale configuration response includes a URL');
      assert.equal(await page.locator('a[href="/commercial-inquiry?service=institutional-training&consultation=training"]').count(), 1);
      await page.route(destination, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Mock booking destination</h1>' }));
      await link.click();
      await page.getByRole('heading', { name: 'Mock booking destination' }).waitFor();
      return { integration: 'MOCKED; provider never contacted and no booking created' };
    } finally { await context.close(); }
  });
  await check('Existing EPDG research and internship boundaries', async () => {
    const site = running.find(item => item.entity === 'EPDG');
    const context = await contextFor(site.base);
    try {
      const page = await context.newPage();
      await visit(page, site.base + '/research');
      await page.getByText('49 of 49 works', { exact: true }).waitFor();
      await page.getByLabel('Search titles and abstracts').fill('zzzx-no-results');
      await page.getByText('0 of 49 works', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Reset filters', exact: true }).click();
      await page.getByText('49 of 49 works', { exact: true }).waitFor();
      await visit(page, site.base + '/global-internship-program');
      assert.equal(await page.getByRole('link', { name: 'Open the 2027 internship application', exact: true }).getAttribute('href'), 'https://docs.google.com/forms/d/e/1FAIpQLSct0beq8VHPv9zhRreBFv8fK8HWGIGNp2YmuRGiOiL7RPoGFQ/viewform');
      await visit(page, site.base + '/intern-portal');
      assert.equal(await page.getByRole('link', { name: /Open the restricted portal sign-in/ }).getAttribute('href'), 'https://epdg.netlify.app/login');
      return { externalForms: 'Links inspected; no submissions or sign-in attempted' };
    } finally { await context.close(); }
  });
} catch (error) { failures.push({ name: 'Test setup', error: error.message }); }
finally {
  if (browser) await browser.close();
  await Promise.all(servers.map(server => new Promise(done => server.close(done))));
  const git = args => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  const report = { observedAt: new Date().toISOString(), revision: git(['rev-parse', 'HEAD']), workingTreeDirty: Boolean(git(['status', '--porcelain'])), node: process.version, artifactIndexSha256: assetHashes, scope: 'Local built pages. Functional form, booking, newsletter and resource integration cases explicitly mocked. All external network blocked. No production submissions, logins, private downloads or payments.', result: failures.length ? 'FAIL' : 'PASS', observations, failures };
  writeFileSync(resolve(evidence, 'browser-results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`${report.result}: ${observations.length} passing groups; ${failures.length} failures. Evidence: ${evidence}`);
  process.exitCode = failures.length ? 1 : 0;
}
