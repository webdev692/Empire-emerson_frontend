import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { fileURLToPath } from 'node:url';
import { createServer } from '../EPDG-Landing-Page/node_modules/vite/dist/node/index.js';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createProductDownloadHandler, maxProductBytes, validateProductRequest } from '../shared/commercial-products-server.mjs';

const origin = 'https://synthetic--theemerson.netlify.app';
const token = 't'.repeat(43);
const envValues = { COMMERCIAL_PRODUCTS_MODE: 'sandbox', COMMERCIAL_CRM_PRODUCTS_URL: 'https://synthetic--emerson-crm.netlify.app/api/commercial/products', COMMERCIAL_INTAKE_TOKEN: 'b'.repeat(43) };
const context = { deploy: { context: 'deploy-preview', published: false } };
const request = (body, options = {}) => new Request(origin + '/.netlify/functions/commercial-products', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body), ...options });
const handler = (fetcher, values = envValues) => createProductDownloadHandler({ env: key => values[key], fetch: fetcher, now: () => Date.parse('2026-12-12T00:00:00Z') });
const ready = () => ({ ok: true, status: 'ready', downloads: [{ productId: 'SYNTHETIC-PDF', version: '1.0.0', title: 'Synthetic resource', token: 'd'.repeat(43), expiresAt: '2099-01-01T00:00:00.000Z' }] });
const attachment = (bytes = '%PDF-1.7\nSynthetic test only.', overrides = {}) => new Response(bytes, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="synthetic.pdf"', ...overrides } });

test('resource requests accept only bounded capability or approved product selectors', () => {
  assert.deepEqual(validateProductRequest({ action: 'claim', token }), { action: 'claim', payload: { token } });
  assert.deepEqual(validateProductRequest({ action: 'free-download', productId: 'SYNTHETIC', version: '1.0.0' }), { action: 'free-download', payload: { productId: 'SYNTHETIC', version: '1.0.0' } });
  for (const body of [{ action: 'claim', token, email: 'not-needed@example.invalid' }, { action: 'claim', token: 'short' }, { action: 'download', token, productId: '../secret', version: '1.0.0' }, { action: 'free-download', productId: 'SYNTHETIC', version: '1.0.0', newsletterConsent: true }, { action: 'free-download', productId: 'SYNTHETIC', version: '1.0.0', storageKey: 'private/file' }, { action: 'checkout', token }]) assert.equal(validateProductRequest(body), null);
});
test('default-off, production, missing context and unapproved destinations cannot forward', async () => {
  let calls = 0;
  const fetcher = async () => { calls++; return attachment(); };
  for (const values of [{}, { ...envValues, COMMERCIAL_PRODUCTS_MODE: 'production' }, { ...envValues, COMMERCIAL_CRM_PRODUCTS_URL: 'https://emerson-crm.netlify.app/api/commercial/products' }, { ...envValues, COMMERCIAL_CRM_PRODUCTS_URL: 'https://synthetic--emerson-crm.netlify.app/api/commercial/products?token=secret' }, { ...envValues, COMMERCIAL_CRM_PRODUCTS_URL: 'https://synthetic--emerson-crm.netlify.app:444/api/commercial/products' }, { ...envValues, COMMERCIAL_CRM_PRODUCTS_URL: 'https://other.invalid/api/commercial/products' }]) assert.equal((await handler(fetcher, values)(request({ action: 'claim', token }), context)).status, 503);
  for (const deployment of [{}, { deploy: { context: 'production' } }, { deploy: { context: 'deploy-preview', published: true } }]) assert.equal((await handler(fetcher)(request({ action: 'claim', token }), deployment)).status, 503);
  assert.equal(calls, 0);
});
test('POST and exact origin are required; capabilities in query strings are rejected', async () => {
  const run = handler(async () => { throw new Error('must not forward'); });
  assert.equal((await run(new Request(origin + '/.netlify/functions/commercial-products'), context)).status, 405);
  assert.equal((await run(request({ action: 'claim', token }, { headers: { Origin: 'https://other.invalid', 'Content-Type': 'application/json' } }), context)).status, 403);
  assert.equal((await run(new Request(origin + '/.netlify/functions/commercial-products?token=bad', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: '{}' }), context)).status, 403);
  assert.equal((await run(request({ action: 'claim', token, padding: 'x'.repeat(2500) }), context)).status, 400);
});
test('claim forwards only server bearer and validated body without redirects or client origin', async () => {
  let call;
  const run = handler(async (url, init) => { call = { url, init }; return Response.json(ready()); });
  const response = await run(request({ action: 'claim', token }), context);
  assert.equal(response.status, 200); assert.deepEqual(await response.json(), ready());
  assert.equal(call.url, envValues.COMMERCIAL_CRM_PRODUCTS_URL + '/claim');
  assert.deepEqual(JSON.parse(call.init.body), { token });
  assert.equal(call.init.redirect, 'error'); assert.equal(call.init.credentials, 'omit');
  assert.equal(call.init.headers.Origin, undefined);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
});
test('unpaid, revoked, expired, malformed and duplicate claims never produce download tokens', async () => {
  for (const status of [403, 404, 409, 429, 503]) {
    const response = await handler(async () => Response.json({ error: 'private provider details' }, { status }))(request({ action: 'claim', token }), context);
    assert.equal(response.status, status); assert.doesNotMatch(await response.text(), /private provider|downloads|token/);
  }
  for (const value of [{ ...ready(), status: 'pending' }, { ...ready(), unexpected: true }, { ...ready(), downloads: [] }, { ...ready(), downloads: [ready().downloads[0], ready().downloads[0]] }, { ...ready(), downloads: [{ ...ready().downloads[0], expiresAt: '2020-01-01T00:00:00Z' }] }]) assert.equal((await handler(async () => Response.json(value))(request({ action: 'claim', token }), context)).status, 502);
});
test('free and entitled downloads return only validated bounded attachments', async () => {
  for (const body of [{ action: 'free-download', productId: 'SYNTHETIC', version: '1.0.0' }, { action: 'download', token, productId: 'SYNTHETIC', version: '1.0.0' }]) {
    let forwarded;
    const response = await handler(async (url, init) => { forwarded = { url, payload: JSON.parse(init.body) }; return attachment(); })(request(body), context);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), '%PDF-1.7\nSynthetic test only.');
    assert.equal(forwarded.url, envValues.COMMERCIAL_CRM_PRODUCTS_URL + '/' + body.action);
    assert.equal(Object.hasOwn(forwarded.payload, 'newsletterConsent'), false);
    assert.equal(response.headers.get('content-disposition'), 'attachment; filename="synthetic.pdf"');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});
test('binary limits, MIME, filenames, signatures, and network failures fail closed', async () => {
  const body = { action: 'free-download', productId: 'SYNTHETIC', version: '1.0.0' };
  const factories = [
    () => attachment('not a PDF'),
    () => attachment(undefined, { 'Content-Type': 'text/html' }),
    () => attachment(undefined, { 'Content-Disposition': 'attachment; filename="../private.pdf"' }),
    () => attachment(undefined, { 'Content-Disposition': 'inline; filename="synthetic.pdf"' }),
    () => attachment(undefined, { 'Content-Length': String(maxProductBytes + 1) }),
    () => attachment(Buffer.alloc(maxProductBytes + 1)),
    () => attachment(undefined, { 'Content-Length': '1' }),
    () => { throw new Error('private transport detail'); },
  ];
  for (const factory of factories) {
    const response = await handler(async () => factory())(request(body), context);
    assert.equal(response.status, 502); assert.doesNotMatch(await response.text(), /private transport|private.pdf/);
  }
});
test('public product components exclude drafts and explain access without purchase or marketing gates', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom' });
  try {
    const { visibleResourceProducts, publicResourceProducts } = await server.ssrLoadModule('/shared/digital-resource-products.ts');
    const { DigitalResourceProducts } = await server.ssrLoadModule('/shared/DigitalResourceProducts.tsx');
    assert.deepEqual(publicResourceProducts, []);
    const product = { productId: 'X-SYN-01', version: '1.0.0', title: 'Synthetic resource', summary: 'Test-only metadata.', audience: 'Test readers', formats: ['PDF'], accessibility: 'Synthetic format review statement.', license: 'Synthetic review license only.', support: 'Synthetic support statement.', access: 'free', status: 'approved', publicationApproved: true, downloadApproved: true };
    const offer = { id: product.productId, ownerBrand: 'TEE', serviceId: 'digital-resources', title: 'Synthetic offer', summary: 'Synthetic registry fixture only.', scope: ['One fictional resource'], exclusions: ['No real product'], turnaround: null, price: { currency: 'USD', kind: 'free', amountMinor: 0, interval: null, sourceText: 'Synthetic free resource' }, status: 'approved', publication: { previewApproved: true, publicApproved: true, checkoutApproved: false }, contractingEntityKey: null, bundleComponents: [], source: { fileName: 'synthetic.json', sha256: 'a'.repeat(64), recordId: product.productId }, flagship: false };
    const registry = { schemaVersion: 1, registryVersion: 'synthetic-v1', offers: [offer] };
    assert.equal(visibleResourceProducts([product, product], registry).length, 1);
    assert.deepEqual(visibleResourceProducts([product]), [], 'Metadata alone cannot publish a product absent from the approved registry');
    for (const changes of [{ status: 'draft' }, { publicationApproved: false }, { accessibility: '' }, { license: '' }, { version: '../../file' }, { access: 'entitlement' }]) assert.deepEqual(visibleResourceProducts([{ ...product, ...changes }], registry), []);
    for (const changes of [{ status: 'inquiry-only' }, { status: 'draft', publication: { previewApproved: false, publicApproved: false, checkoutApproved: false } }, { publication: { previewApproved: true, publicApproved: false, checkoutApproved: false } }, { existingPublicCatalog: true, revenueType: 'existing_registration' }]) assert.deepEqual(visibleResourceProducts([product], { ...registry, offers: [{ ...offer, ...changes }] }), []);
    const canonical = { ...offer, id: 'X-OTHER-01', source: { ...offer.source, recordId: 'X-OTHER-01' } };
    assert.deepEqual(visibleResourceProducts([product], { ...registry, offers: [{ ...offer, revenueType: 'alias', canonicalOfferId: canonical.id }, canonical] }), [], 'Aliases cannot become standalone products');
    const paid = { ...offer, price: { currency: 'USD', kind: 'fixed', amountMinor: 100, interval: null, sourceText: 'Synthetic $1' } };
    assert.deepEqual(visibleResourceProducts([product], { ...registry, offers: [paid] }), [], 'Paid resource cannot be advertised as a free download');
    assert.equal(visibleResourceProducts([{ ...product, access: 'entitlement' }], { ...registry, offers: [paid] }).length, 1);
    const html = renderToStaticMarkup(createElement(DigitalResourceProducts, { catalog: [product], registry }));
    assert.match(html, /Version 1\.0\.0/); assert.match(html, /no purchase, email address or newsletter signup/);
    assert.match(html, /Included formats/); assert.match(html, /Permitted use/); assert.match(html, /Download free resource/);
    assert.doesNotMatch(html, /<form|checkout|payment-link|storageKey/);
    const held = renderToStaticMarkup(createElement(DigitalResourceProducts, { catalog: [{ ...product, downloadApproved: false }], registry }));
    assert.doesNotMatch(held, /<button/);
  } finally { await server.close(); }
});
