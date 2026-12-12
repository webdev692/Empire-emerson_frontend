import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createServer } from '../EPDG-Landing-Page/node_modules/vite/dist/node/index.js';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { validateIntake } from '../shared/commercial-server.mjs';

const fixture = { id: 'synthetic-resource', title: 'Synthetic resource', provider: 'Synthetic provider', summary: 'Test-only directory metadata.', audience: 'Synthetic readers', sourceUrl: 'https://provider.example.invalid/about', destinationUrl: 'https://provider.example.invalid/resource', verifiedOn: '2026-12-12', accessConditions: 'Synthetic free resource access statement.', relationship: 'independent', disclosure: null, publicationApproved: true, verificationApproved: true, relationshipApproved: false, affiliateAccountApproved: false, affiliateUrl: null };

test('resource directory remains planning-only until explicit source and relationship approvals', async t => {
  const registryFile = new URL('../shared/commercial-offer-registry.json', import.meta.url);
  const beforeRegistry = readFileSync(registryFile, 'utf8');
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom' });
  try {
    const config = await server.ssrLoadModule('/shared/resource-directory.ts');
    const { default: Directory } = await server.ssrLoadModule('/shared/ResourceDirectoryPlanning.tsx');
    await t.test('default public resources, affiliate URLs and newsletter identity are empty', () => {
      assert.deepEqual(config.publicResourceDirectory, []);
      assert.deepEqual(config.visibleResourceDirectory(), []);
      assert.equal(config.publicNewsletterIdentity.name, null);
      assert.equal(config.newsletterDisplayName(), null);
      assert.equal(config.resourceMembershipStatus, 'concept-only');
    });
    await t.test('unverified, unpublished and malformed destinations cannot become recommendations', () => {
      assert.equal(config.visibleResourceDirectory([fixture, fixture]).length, 1);
      for (const changes of [{ verificationApproved: false }, { publicationApproved: false }, { verifiedOn: '2026-02-30' }, { sourceUrl: 'https://provider.example.invalid/?utm_source=tracking' }, { destinationUrl: 'javascript:alert(1)' }, { destinationUrl: 'https://provider.example.invalid/?token=private' }, { destinationUrl: 'https://provider.example.invalid/#token=private' }, { sourceUrl: 'https://provider.example.invalid/#access_token=private' }, { destinationUrl: 'https://provider.example.invalid/?email=person%40example.invalid' }, { destinationUrl: 'https://provider.example.invalid/?affiliate=unapproved' }, { destinationUrl: 'https://127.0.0.1/private' }, { destinationUrl: 'https://[::ffff:127.0.0.1]/private' }, { affiliateUrl: 'https://affiliate.example.invalid/click' }]) assert.deepEqual(config.visibleResourceDirectory([{ ...fixture, ...changes }]), []);
    });
    await t.test('commercial links require explicit approval and adjacent disclosure without automatic tracking', () => {
      const affiliate = { ...fixture, relationship: 'affiliate', relationshipApproved: true, affiliateAccountApproved: true, affiliateUrl: 'https://affiliate.example.invalid/resource?ref=synthetic', disclosure: 'Synthetic disclosure for a test fixture; no actual relationship.' };
      assert.equal(config.visibleResourceDirectory([affiliate])[0].href, affiliate.affiliateUrl);
      for (const changes of [{ relationshipApproved: false }, { affiliateAccountApproved: false }, { affiliateUrl: null }, { disclosure: '' }, { publicationApproved: false }]) assert.deepEqual(config.visibleResourceDirectory([{ ...affiliate, ...changes }]), []);
      const html = renderToStaticMarkup(createElement(Directory, { listings: [affiliate] }));
      assert.match(html, /sponsored nofollow noopener noreferrer/);
      assert.match(html, /referrerPolicy="no-referrer"/i);
      assert.ok(html.indexOf(affiliate.disclosure) < html.indexOf('Visit the provider'));
      assert.doesNotMatch(html, /<script|<form|tracking-pixel|data-commercial-cta/);
    });
    await t.test('default planning component has no provider links, membership purchase or signup form', () => {
      const html = renderToStaticMarkup(createElement(Directory));
      assert.match(html, /No provider listings or affiliate links are active/);
      assert.match(html, /data-membership-status="concept-only"/);
      assert.match(html, /No membership purchase or enrollment is available/);
      assert.match(html, /href="\/resources"/);
      assert.match(html, /href="\/newsletter"/);
      assert.doesNotMatch(html, /href="https:|<form|<input|<button|\$\d|checkout|subscription/);
    });
    await t.test('newsletter naming is optional and cannot alter explicit independent consent or preferences', () => {
      assert.equal(config.newsletterDisplayName({ name: 'Synthetic Brief', publicationApproved: false }), null);
      assert.equal(config.newsletterDisplayName({ name: 'Synthetic Brief', publicationApproved: true }), 'Synthetic Brief');
      const request = { kind: 'newsletter', service: 'general', idempotencyKey: 'b46fdd6b-6fe5-45ec-91ce-aa3d86ef7867', name: '', email: 'synthetic@example.invalid', message: '', organization: '', contactConsent: false, newsletterConsent: false, privacyVersion: '2026-12-commercial-v1' };
      assert.equal(validateIntake(request, 'TEE'), null);
      assert.equal(validateIntake({ ...request, contactConsent: true }, 'TEE'), null);
      const preferences = { brands: ['helena', 'darin', 'TEE', 'TEA', 'EPDG'], topics: ['general', 'research-communication', 'operations-sports', 'institutional-training', 'educational-resources', 'partnership', 'sponsorship', 'digital-resources'] };
      assert.deepEqual(validateIntake({ ...request, newsletterConsent: true, preferences }, 'TEE').preferences, preferences);
    });
    await t.test('resource planning never creates or mutates commercial offers', () => {
      config.visibleResourceDirectory([fixture]);
      assert.equal(readFileSync(registryFile, 'utf8'), beforeRegistry);
    });
  } finally { await server.close(); }
});
