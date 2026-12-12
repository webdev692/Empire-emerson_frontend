import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from '../Agency_LandingPage/node_modules/vite/dist/node/index.js';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const officialLinks = ['https://www.irs.gov/individuals/free-tax-return-preparation-for-qualifying-taxpayers', 'https://www.irs.gov/e-file-do-your-taxes-for-free', 'https://www.irs.gov/tax-professionals/choosing-a-tax-professional'];
const fixture = { id: 'A-SYN-01', ownerBrand: 'TEA', serviceId: 'educational-resources', title: 'Synthetic educational fixture', summary: 'Fictional public approval test only.', scope: ['Synthetic educational scope'], exclusions: ['No regulated service'], turnaround: null, price: { currency: 'USD', kind: 'free', amountMinor: 0, interval: null, sourceText: 'Synthetic free resource' }, status: 'approved', publication: { previewApproved: true, publicApproved: true, checkoutApproved: false }, contractingEntityKey: null, bundleComponents: [], source: { fileName: 'synthetic.json', sha256: 'a'.repeat(64), recordId: 'A-SYN-01' }, flagship: false };

test('Agency active pages preserve tax education and hold legacy paid offerings', async t => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, resolve: { dedupe: ['react', 'react-dom'] }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom' });
  try {
    const { agencyPages } = await server.ssrLoadModule('/Agency_LandingPage/src/ModernContent.tsx');
    const { ServicesOverview } = await server.ssrLoadModule('/Agency_LandingPage/src/ModernAgencyComponents.tsx');
    const { default: Availability } = await server.ssrLoadModule('/shared/AgencyServiceAvailability.tsx');
    const { default: Services, ServicesGateway } = await server.ssrLoadModule('/shared/ServicesPricing.tsx');
    const { publicPages } = await server.ssrLoadModule('/Agency_LandingPage/src/PublicPages.tsx');
    await t.test('existing tax route and navigation offer document readiness and all official free-filing sources', () => {
      const page = agencyPages.find(row => row.path === '/tax-preparation');
      assert.ok(page);
      assert.match(page.title, /Tax document readiness/);
      assert.doesNotMatch(page.description, /inquiries|planning estimates/);
      const html = renderToStaticMarkup(page.content);
      assert.match(html, /Paid tax preparation is not offered through this website/);
      for (const link of officialLinks) assert.ok(html.includes(`href="${link}"`));
      assert.doesNotMatch(html, /mailto:|Write a service inquiry|Ask about tax preparation|guide.*\.pdf|\$\d/i);
      const cards = renderToStaticMarkup(createElement(ServicesOverview));
      assert.match(cards, /href="\/tax-preparation"/);
      assert.match(cards, /Tax document readiness/);
      assert.doesNotMatch(cards, /tax preparation inquiries|>Tax preparation</i);
    });
    await t.test('active Agency pages no longer promote guide estimates while historical founder background is retained', () => {
      for (const page of agencyPages) {
        const html = renderToStaticMarkup(page.content);
        assert.doesNotMatch(html, /The_Emerson_Agency_Customer_Service_and_Pricing_Guide\.pdf|Published planning estimates|arranging paid preparation|tax-preparation inquiries/i, page.path);
      }
      const founder = renderToStaticMarkup(agencyPages.find(row => row.path === '/founder').content);
      assert.match(founder, /professional background spans tax preparation, insurance, and financial coaching/);
      assert.match(founder, /Paid tax preparation is not offered through this website/);
    });
    await t.test('existing pricing route retains classes and resources without legacy prices or guide promotion', () => {
      const html = renderToStaticMarkup(createElement(Services, { entity: 'TEA' }));
      assert.match(html, /Educational services &amp; access/);
      assert.match(html, /href="\/classes"/);
      assert.match(html, /fee waivers/);
      assert.match(html, /href="\/financial-resources"/);
      for (const link of officialLinks.slice(0, 2)) assert.ok(html.includes(`href="${link}"`));
      assert.doesNotMatch(html, /sp-service|Request a service by email|guides\/|\$\d|Guide price/);
      const metadata = publicPages.find(row => row.path === '/services-pricing');
      assert.match(metadata.title, /Educational Services/);
      assert.doesNotMatch(metadata.description, /estimated prices/);
      assert.doesNotMatch(renderToStaticMarkup(createElement(ServicesGateway, { entity: 'TEA' })), /14 documented|planning estimates/i);
    });
    await t.test('current educational slots require explicit canonical public approval and exclude draft, regulated or historical catalog entries', () => {
      assert.doesNotMatch(renderToStaticMarkup(createElement(Availability)), /commercial-inquiry\?/);
      const render = (changes = {}, offerIds = ['A-SYN-01']) => renderToStaticMarkup(createElement(Availability, { registry: { schemaVersion: 1, registryVersion: 'synthetic-v1', offers: [{ ...fixture, ...changes }] }, offerIds }));
      assert.match(render(), /commercial-inquiry\?service=educational-resources&amp;offer=A-SYN-01/);
      assert.doesNotMatch(render({}, []), /commercial-inquiry\?/);
      for (const changes of [{ status: 'draft' }, { publication: { previewApproved: true, publicApproved: false, checkoutApproved: false } }, { serviceId: 'general' }, { ownerBrand: 'EPDG' }, { existingPublicCatalog: true, revenueType: 'existing_registration' }]) assert.doesNotMatch(render(changes), /commercial-inquiry\?/);
    });
  } finally { await server.close(); }
});
