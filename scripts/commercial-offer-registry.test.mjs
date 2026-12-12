import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateOfferRegistry, projectOfferRegistry, getInquiryOffer, offerDeliveryComponents } from '../shared/commercial-offer-registry.mjs';
import { importCommercialSources } from './import-commercial-offers.mjs';

// Explicitly synthetic fixtures. None are written into the customer catalog.
const offer = (id = 'X-SYN-01', changes = {}) => ({
  id, ownerBrand: 'HELENA', serviceId: 'research-communication', title: 'Synthetic test offer', summary: 'Synthetic validation fixture only.',
  scope: ['One synthetic output'], exclusions: ['No customer service is offered by this fixture.'], turnaround: null,
  price: { currency: 'USD', kind: 'fixed', amountMinor: 39900, interval: null, sourceText: 'Synthetic $399 fixture' },
  status: 'inquiry-only', publication: { previewApproved: true, publicApproved: false, checkoutApproved: false },
  contractingEntityKey: null, bundleComponents: [], source: { fileName: 'synthetic.json', sha256: 'a'.repeat(64), recordId: id }, flagship: true, ...changes,
});
const registry = offers => ({ schemaVersion: 1, registryVersion: 'synthetic-v1', offers });
const clone = value => structuredClone(value);

test('runtime artifact contains only eligible offers and missing sources never create a fabricated catalog', () => {
  const current = JSON.parse(readFileSync(new URL('../shared/commercial-offer-registry.json', import.meta.url), 'utf8'));
  assert.equal(validateOfferRegistry(current).valid, true);
  assert.deepEqual(projectOfferRegistry(current, { preview: true }), current, 'runtime artifact must already exclude held, draft and unapproved records');
  if (current.registryVersion.startsWith('sources-pending')) {
    assert.deepEqual(current.offers, []);
    assert.equal(validateOfferRegistry(current, { expectedOfferCount: 68 }).valid, false);
  }
  assert.throws(() => importCommercialSources([]), /All expected original/);
});

test('duplicate identifiers, unknown fields and missing explicit approvals fail validation', () => {
  assert.equal(validateOfferRegistry(registry([offer(), offer()])).valid, false);
  assert.equal(validateOfferRegistry(registry([offer('X-SYN-01', { privateEmail: 'synthetic@example.invalid' })])).valid, false);
  const incomplete = offer(); delete incomplete.publication;
  assert.equal(validateOfferRegistry(registry([incomplete])).valid, false);
});

test('held and draft offers cannot be approved, queried, or serialized into projections', () => {
  for (const status of ['hold', 'draft']) {
    const candidate = registry([offer('X-SYN-01', { status, publication: { previewApproved: false, publicApproved: false, checkoutApproved: false } })]);
    assert.equal(validateOfferRegistry(candidate).valid, true);
    assert.equal(projectOfferRegistry(candidate, { preview: true }).offers.length, 0);
    assert.equal(getInquiryOffer(candidate, 'X-SYN-01', { preview: true }), null);
    candidate.offers[0].publication.previewApproved = true;
    assert.equal(validateOfferRegistry(candidate).valid, false);
  }
});

test('inquiry-only offers have no checkout and preview approval cannot become production publication', () => {
  const candidate = registry([offer()]);
  assert.equal(getInquiryOffer(candidate, 'X-SYN-01'), null);
  assert.equal(getInquiryOffer(candidate, 'X-SYN-01', { preview: true }).publication.checkoutApproved, false);
  candidate.offers[0].publication.checkoutApproved = true;
  assert.equal(validateOfferRegistry(candidate).valid, false);
});

test('bundle references must resolve and cannot duplicate, self-reference, or form cycles', () => {
  const component = offerId => ({ offerId, quantity: 1, deliveryBrand: 'HELENA' });
  for (const components of [[component('X-MISS-01')], [component('X-SYN-01')], [component('X-SYN-02'), component('X-SYN-02')]]) {
    assert.equal(validateOfferRegistry(registry([offer('X-SYN-01', { bundleComponents: components }), offer('X-SYN-02')])).valid, false);
  }
  const cycle = registry([offer('X-SYN-01', { bundleComponents: [component('X-SYN-02')] }), offer('X-SYN-02', { bundleComponents: [component('X-SYN-01')] })]);
  assert.equal(validateOfferRegistry(cycle).valid, false);
});

test('a bundle with a withheld component is also withheld without exposing component details', () => {
  const candidate = registry([offer('X-SYN-01', { bundleComponents: [{ offerId: 'X-SYN-02', quantity: 1, deliveryBrand: 'HELENA' }] }), offer('X-SYN-02', { status: 'hold', publication: { previewApproved: false, publicApproved: false, checkoutApproved: false } })]);
  assert.deepEqual(projectOfferRegistry(candidate, { preview: true }).offers, []);
});

test('bundle delivery metadata never creates additional external sales or assumed allocations', () => {
  const candidate = registry([offer('X-SYN-01', { bundleComponents: [{ offerId: 'X-SYN-02', quantity: 1, deliveryBrand: 'HELENA' }] }), offer('X-SYN-02', { price: { currency: 'USD', kind: 'fixed', amountMinor: 25000, interval: null, sourceText: 'Synthetic $250 component' } })]);
  const original = clone(candidate);
  assert.equal(getInquiryOffer(candidate, 'X-SYN-01', { preview: true }).price.amountMinor, 39900);
  assert.deepEqual(offerDeliveryComponents(candidate, 'X-SYN-01', { preview: true }), [{ offerId: 'X-SYN-02', quantity: 1, deliveryBrand: 'HELENA', externalRevenue: false }]);
  assert.deepEqual(candidate, original);
});

test('prices cannot be coerced, rounded, invented for quotes, or assigned an implied recurring interval', () => {
  for (const price of [{ amountMinor: 39.9 }, { amountMinor: '39900' }, { kind: 'quote', amountMinor: 39900 }, { kind: 'recurring', interval: null }, { kind: 'free', amountMinor: 1 }]) {
    const item = offer(); Object.assign(item.price, price);
    assert.equal(validateOfferRegistry(registry([item])).valid, false);
  }
});

test('source import retains exact prices/scope, hashes original bytes, and rejects unknown source formats', () => {
  const item = offer(); delete item.source;
  const sources = [{ fileName: 'synthetic.json', contents: JSON.stringify({ schemaVersion: 1, offers: [item] }) }];
  const options = { expectedSources: [{ fileName: 'synthetic.json', ownerBrand: 'HELENA', expectedOffers: 1 }] };
  const result = importCommercialSources(sources, options);
  assert.deepEqual(result.registry.offers[0].price, item.price);
  assert.deepEqual(result.registry.offers[0].scope, item.scope);
  assert.match(result.registry.offers[0].source.sha256, /^[a-f0-9]{64}$/);
  assert.equal(result.report.uniqueOfferIds, 1);
  assert.equal(result.registry.offers[0].contractingEntityKey, null);
  assert.throws(() => importCommercialSources([{ fileName: 'synthetic.json', contents: '{"products":[]}' }], options), /Source adapter required/);
  assert.throws(() => importCommercialSources(sources, { expectedSources: [{ ...options.expectedSources[0], expectedOffers: 68 }] }), /count mismatch/);
});

test('original draft adapter preserves exact USD scope and planning status without publishing launch labels', () => {
  const item = { id: 'H-SYN-01', category: 'Research', name: 'Synthetic source offer', price_usd: 12.34, billing: 'fixed', delivery_hours_estimate: 1, turnaround: 'Synthetic schedule', scope: 'Exact synthetic source scope.', exclusions: 'No real deliverable.', status: 'launch', suggested_routing: 'Synthetic only', currency: 'USD', live_checkout_enabled: false, public_status: 'draft', cta: 'Request information', price_is_proposed: true };
  const original = { version: 'synthetic-review-draft', status: 'Owner review only; do not publish', seller_display_name: 'Synthetic test', legal_contracting_entity: 'UNCONFIRMED', routing_note: 'Synthetic only', offers: [item] };
  const options = { expectedSources: [{ fileName: 'synthetic.json', ownerBrand: 'HELENA', expectedOffers: 1, sourceVersion: original.version }] };
  const run = value => importCommercialSources([{ fileName: 'synthetic.json', contents: JSON.stringify(value) }], options);
  const imported = run(original);
  assert.equal(imported.privateRegistry.offers[0].price.amountMinor, 1234);
  assert.equal(imported.privateRegistry.offers[0].status, 'draft');
  assert.deepEqual(imported.privateRegistry.offers[0].scope, [item.scope]);
  assert.deepEqual(imported.registry.offers, []);
  assert.equal(imported.report.readinessRecords[0].status, 'launch');
  for (const change of [{ public_status: 'approved' }, { live_checkout_enabled: true }, { price_usd: '12.34' }, { billing: 'unknown' }, { price_is_proposed: false }]) {
    const changed = clone(original); Object.assign(changed.offers[0], change);
    assert.throws(() => run(changed));
  }
});

test('aliases resolve to canonical prices and cannot create independent billable offers or alias chains', () => {
  const canonical = offer('X-SYN-01');
  const alias = offer('X-SYN-02', { canonicalOfferId: canonical.id, revenueType: 'alias', relatedOfferIds: [canonical.id] });
  const candidate = registry([canonical, alias]);
  assert.equal(validateOfferRegistry(candidate).valid, true);
  assert.equal(getInquiryOffer(candidate, alias.id, { preview: true }).id, canonical.id);
  const altered = clone(candidate); altered.offers[1].price.amountMinor = 1;
  assert.equal(validateOfferRegistry(altered).valid, false);
  const chain = registry([canonical, alias, offer('X-SYN-03', { canonicalOfferId: alias.id, revenueType: 'alias' })]);
  assert.equal(validateOfferRegistry(chain).valid, false);
  canonical.status = 'hold'; canonical.publication.previewApproved = false;
  assert.deepEqual(projectOfferRegistry(candidate, { preview: true }).offers, []);
});

test('source-only component references retain unspecified quantity and must match canonical delivery owner', () => {
  const candidate = registry([offer('X-SYN-01', { bundleComponents: [{ offerId: 'X-SYN-02', quantity: null, deliveryBrand: 'HELENA' }] }), offer('X-SYN-02')]);
  assert.equal(validateOfferRegistry(candidate).valid, true);
  assert.deepEqual(offerDeliveryComponents(candidate, 'X-SYN-01', { preview: true }), [{ offerId: 'X-SYN-02', quantity: null, deliveryBrand: 'HELENA', externalRevenue: false }]);
  candidate.offers[0].bundleComponents[0].deliveryBrand = 'DARIN';
  assert.equal(validateOfferRegistry(candidate).valid, false);
});

test('related discovery references never expose withheld source identifiers', () => {
  const candidate = registry([offer('X-SYN-01', { relatedOfferIds: ['X-SYN-02'] }), offer('X-SYN-02', { status: 'draft', publication: { previewApproved: false, publicApproved: false, checkoutApproved: false } })]);
  const projected = projectOfferRegistry(candidate, { preview: true });
  assert.deepEqual(projected.offers[0].relatedOfferIds, []);
  assert.equal(JSON.stringify(projected).includes('X-SYN-02'), false);
  candidate.offers[0].relatedOfferIds.push('X-MISSING-01');
  assert.equal(validateOfferRegistry(candidate).valid, false);
});

test('free official resources are non-revenue with no invented checkout charge', () => {
  const free = offer('X-SYN-01', { revenueType: 'non_revenue', price: { currency: 'USD', kind: 'free', amountMinor: 0, interval: null, sourceText: 'Synthetic free resource' } });
  assert.equal(validateOfferRegistry(registry([free])).valid, true);
  free.price = offer().price;
  assert.equal(validateOfferRegistry(registry([free])).valid, false);
});

function syntheticEpdgSource() {
  const offers = Array.from({ length: 24 }, (_, i) => {
    const existing = i < 3, amount = existing ? i * 10 : 399;
    return { id: `P-SYN-${String(i + 1).padStart(2, '0')}`, category: existing ? 'Existing individual education' : 'Institutional training', name: 'Synthetic EPDG reference', price_usd: amount, billing: existing ? 'per_participant' : 'fixed', delivery_hours_estimate: null, turnaround: 'Synthetic schedule', scope: 'Synthetic source scope only.', exclusions: 'Not a customer offer.', status: 'pilot', suggested_routing: 'Synthetic EPDG', currency: 'USD', live_checkout_enabled: false, public_status: 'draft', cta: 'Synthetic information', price_is_proposed: !existing, revenue_type: existing ? amount === 0 ? 'non_revenue' : 'existing_registration' : 'proposed_external_order', component_offer_ids: [], related_offer_ids: [], canonical_offer_id: null, estimated_nonlabor_direct_cost_usd: 0, release_gate: 'Synthetic owner review', legal_contracting_entity: 'UNCONFIRMED', accounting_note: 'Synthetic one external order only', existing_public_catalog: existing };
  });
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const classes = Array.from({ length: 21 }, (_, i) => ({ class_reference: `EPDG-CLASS-${String(i + 1).padStart(2, '0')}`, offer_id: offers[i % 3].id, day: days[Math.floor(i / 3)], time_et: 'Synthetic time', title: 'Synthetic class', advertised_base_usd: (i % 3) * 10, duration_minutes: [60, 90, 120][i % 3], source_url: 'https://emersonprofessionaldevelopment.netlify.app/classes/', eventbrite_event_id: null, route_rule: 'Use existing registration only', special_hold: null }));
  return { version: 'synthetic-epdg-draft', status: 'Owner review only; existing public schedule preserved; no new public publication, intake or checkout', seller_display_name: 'Synthetic EPDG', legal_contracting_entity: 'UNCONFIRMED', routing_note: 'Synthetic only', proposed_legacy_alias_map: { 'H-SYN-01': 'P-SYN-04' }, legacy_alias_map_requires_approval: true, existing_class_routes: classes, offers };
}
function importSyntheticEpdg(value = syntheticEpdgSource()) {
  const legacy = offer('H-SYN-01');
  const sources = [{ fileName: 'legacy-synthetic.json', contents: JSON.stringify({ schemaVersion: 1, offers: [legacy] }) }, { fileName: 'epdg-synthetic.json', contents: JSON.stringify(value) }];
  const expectedSources = [{ fileName: 'legacy-synthetic.json', ownerBrand: 'HELENA', expectedOffers: 1 }, { fileName: 'epdg-synthetic.json', ownerBrand: 'EPDG', expectedOffers: 24, sourceVersion: 'synthetic-epdg-draft' }];
  return importCommercialSources(sources, { expectedSources });
}

test('EPDG class map remains metadata with 21 routes, three existing tiers and 31.5 scheduled hours', () => {
  const result = importSyntheticEpdg();
  assert.equal(result.report.sourceOfferCount, 25, '24 P references plus one synthetic legacy offer; class rows are not added');
  assert.equal(result.report.existingClassRouteCount, 21);
  assert.equal(result.report.existingRegistrationReferenceCount, 3);
  assert.equal(result.report.sourceMetadata[0].existingClassRoutes.reduce((sum, item) => sum + item.duration_minutes, 0), 1890);
  assert.equal(result.registry.offers.some(item => item.ownerBrand === 'EPDG'), false);
  for (const change of [value => { value.existing_class_routes.pop(); }, value => { value.existing_class_routes[1].duration_minutes = 60; }, value => { value.offers[1].price_is_proposed = true; }, value => { value.offers[0].component_offer_ids = null; }, value => { value.existing_class_routes[0].eventbrite_event_id = 'invented-event'; }]) {
    const changed = syntheticEpdgSource(); change(changed); assert.throws(() => importSyntheticEpdg(changed));
  }
});

test('proposed legacy normalization is diagnostic only and cannot rewrite original IDs or canonical links', () => {
  const source = syntheticEpdgSource(), original = clone(source), result = importSyntheticEpdg(source);
  assert.deepEqual(source, original);
  assert.equal(result.privateRegistry.offers.find(item => item.id === 'H-SYN-01').canonicalOfferId, undefined);
  const diagnostic = result.report.normalizationDiagnostics[0];
  assert.equal(diagnostic.from, 'H-SYN-01'); assert.equal(diagnostic.to, 'P-SYN-04');
  assert.equal(diagnostic.applied, false); assert.equal(diagnostic.approvalRequired, true); assert.equal(diagnostic.samePriceBasis, true);
  source.legacy_alias_map_requires_approval = false;
  assert.throws(() => importSyntheticEpdg(source), /approval-required/);
});

test('existing class references never enter new commercial intake even if publication flags are approved', () => {
  for (const free of [true, false]) {
    const item = offer('P-SYN-01', { ownerBrand: 'EPDG', serviceId: 'institutional-training', existingPublicCatalog: true, revenueType: free ? 'non_revenue' : 'existing_registration', status: 'approved', publication: { previewApproved: true, publicApproved: true, checkoutApproved: false }, price: { currency: 'USD', kind: free ? 'free' : 'fixed', amountMinor: free ? 0 : 1000, interval: 'participant', sourceText: 'Synthetic existing class tier' } });
    assert.equal(validateOfferRegistry(registry([item])).valid, true);
    assert.equal(getInquiryOffer(registry([item]), item.id), null);
    assert.equal(getInquiryOffer(registry([item]), item.id, { preview: true }), null);
    assert.deepEqual(projectOfferRegistry(registry([item]), { preview: true }).offers, []);
    item.publication.checkoutApproved = true;
    assert.equal(validateOfferRegistry(registry([item])).valid, false);
  }
});

test('incomplete digital products remain withheld and cannot gain publication through a hold', () => {
  const item = offer('P-SYN-01', { ownerBrand: 'EPDG', serviceId: 'digital-resources', revenueType: 'digital_product', status: 'hold', publication: { previewApproved: false, publicApproved: false, checkoutApproved: false } });
  assert.equal(validateOfferRegistry(registry([item])).valid, true);
  assert.equal(getInquiryOffer(registry([item]), item.id, { preview: true }), null);
  item.publication.previewApproved = true;
  assert.equal(validateOfferRegistry(registry([item])).valid, false);
});
