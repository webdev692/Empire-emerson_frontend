import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createServer } from '../Emerson_Empire/node_modules/vite/dist/node/index.js';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { selectCatalogOffers, visibleSalesCollateral } from '../shared/commercial-sales.mjs';
import { verifyCollateralAssets } from './verify-commercial-collateral.mjs';
import { trackCommercial, setMeasurementConsent } from '../shared/commercial-attribution.ts';

// Fictional test metadata only; never written into a website catalog or original source.
const offer = (id = 'X-SYN-01', changes = {}) => ({ id, ownerBrand: 'HELENA', serviceId: 'research-communication', title: 'Synthetic research fixture', summary: 'Fictional catalog test, not a service.', scope: ['One synthetic output'], exclusions: ['No actual sale'], turnaround: null, price: { currency: 'USD', kind: 'fixed', amountMinor: 4900, interval: null, sourceText: 'Synthetic $49' }, status: 'approved', publication: { previewApproved: true, publicApproved: true, checkoutApproved: false }, contractingEntityKey: null, bundleComponents: [], source: { fileName: 'synthetic.json', sha256: 'a'.repeat(64), recordId: id }, flagship: true, ...changes });
const registry = offers => ({ schemaVersion: 1, registryVersion: 'synthetic-v1', offers });
const source = registry([offer()]);
const asset = (sha256 = 'b'.repeat(64)) => {
  const destination = `/commercial-collateral/synthetic-brochure/1.0.0/${sha256}.pdf`;
  return { id: 'synthetic-brochure', title: 'Synthetic brochure', kind: 'brochure', audience: 'customer', status: 'released', version: '1.0.0', sha256, destination, offerIds: ['X-SYN-01'], approval: { version: '1.0.0', sha256, destination, offerIds: ['X-SYN-01'], registryVersion: 'synthetic-v1', publicationApproved: true, rightsApproved: true, accessibilityReviewed: true, identityApproved: true } };
};

test('catalog filters use only public released canonical offers and never duplicate class tiers', () => {
  const r = registry([offer(), offer('X-SYN-02', { ownerBrand: 'TEA', serviceId: 'educational-resources', price: { currency: 'USD', kind: 'free', amountMinor: 0, interval: null, sourceText: 'Synthetic free' } }), offer('X-SYN-03', { status: 'inquiry-only', price: { currency: 'USD', kind: 'quote', amountMinor: null, interval: null, sourceText: 'Synthetic quote' } }), offer('X-SYN-04', { canonicalOfferId: 'X-SYN-01', revenueType: 'alias' }), offer('X-SYN-05', { existingPublicCatalog: true, revenueType: 'existing_registration' }), offer('X-SYN-06', { publication: { previewApproved: true, publicApproved: false, checkoutApproved: false } })]);
  const before = JSON.stringify(r);
  assert.deepEqual(selectCatalogOffers(r).map(row => row.id), ['X-SYN-01', 'X-SYN-02', 'X-SYN-03']);
  assert.deepEqual(selectCatalogOffers(r, { ownerBrand: 'TEA', serviceId: 'educational-resources', pricing: 'free' }).map(row => row.id), ['X-SYN-02']);
  assert.equal(selectCatalogOffers(r, { pricing: 'priced' })[0].price.amountMinor, 4900);
  assert.deepEqual(selectCatalogOffers(r, { pricing: 'quote' }).map(row => row.id), ['X-SYN-03']);
  for (const filters of [{ pricing: ['free'] }, { ownerBrand: ['HELENA'] }, { flagship: 'true' }, { query: 'private@example.invalid' }]) assert.deepEqual(selectCatalogOffers(r, filters), []);
  assert.equal(JSON.stringify(r), before);
});

test('held components withhold their parent and every dependent collateral link', () => {
  const r = registry([offer('X-SYN-01', { bundleComponents: [{ offerId: 'X-SYN-02', quantity: 1, deliveryBrand: 'HELENA' }] }), offer('X-SYN-02', { status: 'hold', publication: { previewApproved: false, publicApproved: false, checkoutApproved: false } })]);
  assert.deepEqual(selectCatalogOffers(r), []);
  assert.deepEqual(visibleSalesCollateral(r, [asset()]), []);
});

test('collateral needs exact version destination registry and canonical-offer approvals', () => {
  const approved = asset();
  assert.equal(visibleSalesCollateral(source, [approved]).length, 1);
  for (const changes of [{ version: '1.0.1' }, { sha256: 'c'.repeat(64) }, { destination: approved.destination + '?email=private@example.invalid' }, { destination: 'https://drive.google.com/file/d/private/view' }, { offerIds: ['X-SYN-99'] }, { audience: 'internal' }, { kind: 'internal-master' }, { status: 'draft' }, { status: 'withdrawn' }, { privateNotes: 'Do not render' }]) assert.deepEqual(visibleSalesCollateral(source, [{ ...approved, ...changes }]), []);
  for (const field of ['publicationApproved', 'rightsApproved', 'accessibilityReviewed', 'identityApproved']) assert.deepEqual(visibleSalesCollateral(source, [{ ...approved, approval: { ...approved.approval, [field]: false } }]), []);
  for (const changes of [{ version: '2.0.0' }, { sha256: 'd'.repeat(64) }, { destination: '/other.pdf' }, { registryVersion: 'changed-v2' }, { offerIds: [] }]) assert.deepEqual(visibleSalesCollateral(source, [{ ...approved, approval: { ...approved.approval, ...changes } }]), []);
  assert.deepEqual(visibleSalesCollateral(source, [approved, approved]), []);
  assert.deepEqual(visibleSalesCollateral(source, [null, {}, []]), []);
});

test('publication artifact verifies approved bytes and rejects missing changed or orphan collateral', () => {
  const directory = mkdtempSync(join(tmpdir(), 'emerson-collateral-test-'));
  try {
    const bytes = Buffer.from('%PDF-1.4 Synthetic fixture only.');
    const entry = asset(createHash('sha256').update(bytes).digest('hex'));
    const path = join(directory, entry.destination);
    assert.throws(() => verifyCollateralAssets({ registry: source, entries: [entry], directory }), /missing/);
    mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, bytes);
    assert.equal(verifyCollateralAssets({ registry: source, entries: [entry], directory }).approvedFiles, 1);
    writeFileSync(path, 'changed synthetic bytes');
    assert.throws(() => verifyCollateralAssets({ registry: source, entries: [entry], directory }), /bytes/);
    assert.throws(() => verifyCollateralAssets({ registry: source, entries: [], directory }), /Unapproved/);
    assert.throws(() => verifyCollateralAssets({ registry: source, entries: [{ ...entry, audience: 'internal' }], directory }), /unreleased/);
  } finally { assert.ok(realpathSync(directory).startsWith(realpathSync(tmpdir()) + sep)); rmSync(directory, { recursive: true, force: true }); }
});

test('catalog rendered controls are labeled and unreleased configuration has no collateral or prices', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, resolve: { dedupe: ['react', 'react-dom'] }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom' });
  try {
    const { default: Catalog } = await server.ssrLoadModule('/shared/CommercialCatalog.tsx');
    const html = renderToStaticMarkup(createElement(Catalog, { registry: source, collateral: [asset()] }));
    for (const label of ['Filter service packages', 'Provider', 'Service area', 'Pricing', 'Reset filters']) assert.ok(html.includes(label));
    assert.match(html, /aria-live="polite"/);
    assert.ok(html.includes(asset().destination));
    assert.match(html, /version 1.0.0/);
    assert.doesNotMatch(html, /checkout|stripe\.com|approval|registryVersion/);
    const empty = renderToStaticMarkup(createElement(Catalog));
    assert.match(empty, /No service packages or sales brochures are released/);
    assert.match(empty, /href="\/classes"/);
    assert.match(empty, /href="\/resources"/);
    assert.doesNotMatch(empty, /<select|\$\d|commercial-collateral\//);
    assert.deepEqual(JSON.parse(readFileSync(new URL('../shared/commercial-collateral.json', import.meta.url))), []);
  } finally { await server.close(); }
});

test('collateral attribution needs consent and bounded non-personal asset identifiers', () => {
  const names = ['window', 'location', 'localStorage', 'sessionStorage', 'CustomEvent'];
  const original = Object.fromEntries(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const storage = () => { const values = new Map(); return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }; };
  const events = [];
  try {
    Object.defineProperties(globalThis, { window: { configurable: true, value: { dispatchEvent: event => events.push(event) } }, location: { configurable: true, value: { search: '?utm_source=synthetic', pathname: '/professional-services' } }, localStorage: { configurable: true, value: storage() }, sessionStorage: { configurable: true, value: storage() }, CustomEvent: { configurable: true, value: class { constructor(type, init) { this.type = type; this.detail = init.detail; } } } });
    trackCommercial('collateral_open', 'research-communication', 'X-SYN-01', { id: 'synthetic-brochure', version: '1.0.0' }); assert.equal(events.length, 0);
    setMeasurementConsent(true);
    for (const id of ['private@example.invalid', 'https://private.invalid/key', 'contains space']) trackCommercial('collateral_open', 'research-communication', 'X-SYN-01', { id, version: '1.0.0' });
    assert.equal(events.length, 0);
    trackCommercial('collateral_open', 'research-communication', 'X-SYN-01', { id: 'synthetic-brochure', version: '1.0.0' });
    trackCommercial('collateral_open', 'research-communication', 'X-SYN-01', { id: 'synthetic-brochure', version: '1.0.0' });
    assert.equal(events.length, 1); assert.equal(events[0].detail.collateral_id, 'synthetic-brochure'); assert.equal(events[0].detail.offer_id, 'X-SYN-01');
    assert.deepEqual(Object.keys(events[0].detail).sort(), ['collateral_id', 'collateral_version', 'event', 'event_id', 'landing_path', 'offer_id', 'page_path', 'service', 'utm_source'].sort());
    setMeasurementConsent(false); trackCommercial('collateral_open', 'research-communication', 'X-SYN-01', { id: 'synthetic-brochure', version: '1.0.1' }); assert.equal(events.length, 1);
  } finally { for (const name of names) { if (original[name]) Object.defineProperty(globalThis, name, original[name]); else delete globalThis[name]; } }
});
