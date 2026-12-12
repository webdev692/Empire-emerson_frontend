import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from '../EPDG-Landing-Page/node_modules/vite/dist/node/index.js';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';

// Synthetic approval fixtures are used only in this test and never enter a public catalog.
const offer = (changes = {}) => ({ id: 'X-SYN-01', ownerBrand: 'EPDG', serviceId: 'institutional-training', title: 'Synthetic training fixture', summary: 'A fictional test of public approval.', scope: ['Synthetic scope'], exclusions: ['Not a real offering'], turnaround: null, price: { currency: 'USD', kind: 'fixed', amountMinor: 39900, interval: null, sourceText: 'Synthetic $399 price' }, status: 'approved', publication: { previewApproved: true, publicApproved: true, checkoutApproved: false }, contractingEntityKey: null, bundleComponents: [], source: { fileName: 'synthetic.json', sha256: 'a'.repeat(64), recordId: 'X-SYN-01' }, flagship: false, ...changes });
const registry = entry => ({ schemaVersion: 1, registryVersion: 'synthetic-v1', offers: [entry] });
const demo = { id: 'synthetic-demo', offerId: 'X-SYN-01', title: 'Fictional exercise', summary: 'Synthetic example only.', paragraphs: ['Fictional scenario for a publication gate test.'], status: 'approved', publicApproved: true, fictionalExample: true };

test('institutional planning preserves approval, routing and existing programs', async t => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom' });
  try {
    const config = await server.ssrLoadModule('/shared/institutional-training.ts');
    await t.test('public slots start empty and capacity remains unconfirmed', () => {
      assert.deepEqual(config.institutionalPublicContent, { serviceCards: [], demonstrations: [] });
      assert.deepEqual(config.institutionalPageContent(registry(offer())), { services: [], demonstrations: [] });
      assert.equal(config.institutionalCapacityStatus, 'unconfirmed');
    });
    await t.test('only explicit public EPDG institutional approval produces a card without price data', () => {
      const content = { serviceCards: ['X-SYN-01', 'X-SYN-01'], demonstrations: [] };
      const selected = config.institutionalPageContent(registry(offer()), content);
      assert.equal(selected.services.length, 1);
      assert.equal(selected.services[0].inquiryHref, '/commercial-inquiry?service=institutional-training&offer=X-SYN-01');
      assert.doesNotMatch(JSON.stringify(selected), /399|price|sourceText/);
      for (const changes of [
        { status: 'draft', publication: { previewApproved: false, publicApproved: false, checkoutApproved: false } },
        { publication: { previewApproved: true, publicApproved: false, checkoutApproved: false } },
        { ownerBrand: 'TEA' }, { serviceId: 'general' },
        { existingPublicCatalog: true, revenueType: 'existing_registration' },
      ]) assert.deepEqual(config.institutionalPageContent(registry(offer(changes)), content).services, []);
    });
    await t.test('free discovery remains inquiry-only and aliases route once to the canonical service', () => {
      const free = offer({ revenueType: 'non_revenue', price: { currency: 'USD', kind: 'free', amountMinor: 0, interval: null, sourceText: 'Free discovery' } });
      assert.equal(config.institutionalPageContent(registry(free), { serviceCards: ['X-SYN-01'], demonstrations: [] }).services.length, 1);
      const canonical = offer({ ownerBrand: 'HELENA', serviceId: 'research-communication' });
      const alias = offer({ id: 'X-ALIAS-01', serviceId: 'digital-resources', revenueType: 'alias', canonicalOfferId: canonical.id, source: { fileName: 'synthetic.json', sha256: 'a'.repeat(64), recordId: 'X-ALIAS-01' } });
      const secondAlias = { ...alias, id: 'X-ALIAS-02', source: { ...alias.source, recordId: 'X-ALIAS-02' } };
      const candidate = { ...registry(canonical), offers: [canonical, alias, secondAlias] };
      const selected = config.institutionalPageContent(candidate, { serviceCards: [alias.id, secondAlias.id], demonstrations: [] });
      assert.equal(selected.services.length, 1);
      assert.equal(selected.services[0].inquiryHref, '/commercial-inquiry?service=research-communication&offer=X-SYN-01');
      alias.publication = { previewApproved: true, publicApproved: false, checkoutApproved: false };
      assert.equal(config.institutionalPageContent(candidate, { serviceCards: [alias.id], demonstrations: [] }).services.length, 0);
    });
    await t.test('demos require separate public approval, eligible offer and permanent fictional-example label', () => {
      const content = { serviceCards: [], demonstrations: [demo, demo] };
      const selected = config.institutionalPageContent(registry(offer()), content);
      assert.equal(selected.demonstrations.length, 1);
      assert.match(selected.demonstrations[0].label, /Fictional example.*not client work/);
      for (const changes of [{ status: 'draft' }, { publicApproved: false }, { fictionalExample: false }, { offerId: 'X-MISSING-01' }, { paragraphs: [] }]) assert.deepEqual(config.institutionalPageContent(registry(offer()), { serviceCards: [], demonstrations: [{ ...demo, ...changes }] }).demonstrations, []);
    });
    await t.test('existing route renders a manual planning inquiry, no draft packages or demo content', async () => {
      const { default: Page } = await server.ssrLoadModule('/EPDG-Landing-Page/src/scholarship/ProfessionalTraining.tsx');
      const html = renderToStaticMarkup(createElement(Page));
      assert.match(html, /data-instructor-capacity="unconfirmed"/);
      assert.match(html, /21 weekly classes totaling 31\.5 teaching hours/);
      assert.match(html, /href="\/commercial-inquiry\?service=institutional-training"/);
      assert.match(html, /href="\/classes"/);
      assert.match(html, /does not schedule training/);
      assert.doesNotMatch(html, /P-CLS|P-INST|Synthetic|Illustrative learning material|data-offer-id|\$[0-9]/);
    });
    await t.test('legacy institutional landing points to one EPDG planning route on every brand', async () => {
      const { createCommercialPages } = await server.ssrLoadModule('/shared/CommercialPages.tsx');
      for (const brand of ['EPDG', 'TEE', 'TEA']) {
        const page = createCommercialPages(brand).find(page => page.path === '/institutional-training');
        const html = renderToStaticMarkup(page.content);
        const href = `${brand === 'EPDG' ? '' : config.professionalTrainingOrigin}/professional-training`;
        assert.ok(html.includes(`href="${href}"`));
        assert.match(html, /Shared instructor capacity remains unconfirmed/);
      }
    });
    await t.test('authoritative classes retain 21 distinct registrations and 31.5 hours', async () => {
      const { classes } = JSON.parse(await readFile(new URL('../shared/weekly-class-schedule.v1.json', import.meta.url), 'utf8'));
      assert.equal(classes.length, 21);
      assert.equal(classes.reduce((sum, item) => sum + item.durationMinutes, 0) / 60, 31.5);
      assert.equal(new Set(classes.map(item => item.eventbriteId)).size, 21);
      for (const price of [0, 10, 20]) assert.equal(classes.filter(item => item.priceUsd === price).length, 7);
      for (const item of classes) assert.ok(item.eventbriteUrl.startsWith('https://www.eventbrite.com/e/') && item.eventbriteUrl.endsWith(item.eventbriteId));
    });
  } finally { await server.close(); }
});
