/** Offline proposal validation only. No catalog writes, provider calls or activation. */
const fields = ['offer_id','brand','name','source_status','price_usd','billing','proposed_canonical_offer_id','payment_route','component_offer_ids','legal_seller','stripe_live_product_id','stripe_live_price_id','stripe_test_product_id','stripe_test_price_id','live_checkout_enabled','asset_status','tax_code','source_file'];
const rootFields = ['version','purpose','offer_count','route_counts','legacy_aliases_require_approval','source_sha256','mapping'];
const routes = ['Proposed fixed price; release gate','Quote / invoice after approved scope','Recurring agreement; gated billing','Alias only — no independent price','Hold — no checkout','Free / no checkout','Inquiry / approved invoice only','Quote only — no preset price','Third-party payout','Existing Eventbrite only'];
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value, keys) => record(value) && keys.length === Object.keys(value).length && keys.every(key => Object.hasOwn(value,key));
const check = (value, message) => { if (!value) throw Error(message); };
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = list => [...list].sort();
const unique = list => new Set(list).size === list.length;
const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 2000;

export function importPaymentMapping(source, { registry, sourceFiles, expectedCount = 119 }) {
  check(exact(source,rootFields) && source.version === '2026-12-12-batch-h-review' && text(source.purpose), 'Unsupported payment proposal format.');
  check(source.offer_count === expectedCount && source.legacy_aliases_require_approval === true, 'Offer count or legacy approval boundary changed.');
  check(Array.isArray(registry.offers) && registry.offers.length === expectedCount && unique(registry.offers.map(o=>o.id)), 'Validated catalog required.');
  check(Array.isArray(sourceFiles) && sourceFiles.length === 6 && unique(sourceFiles.map(f=>f.fileName)), 'Six verified source registries required.');
  check(record(source.source_sha256) && Object.keys(source.source_sha256).length === 6, 'Six source hashes required.');
  const originals = new Map();
  for (const file of sourceFiles) {
    check(/^[a-f0-9]{64}$/.test(file.sha256) && source.source_sha256[file.fileName] === file.sha256 && Array.isArray(file.content.offers), 'Original registry checksum mismatch.');
    for (const offer of file.content.offers) {
      check(!originals.has(offer.id), 'Duplicate original offer.');
      originals.set(offer.id,{ offer, fileName:file.fileName });
    }
  }
  check(originals.size === expectedCount && same(sorted([...originals.keys()]),sorted(registry.offers.map(o=>o.id))), 'Original offer graph changed.');
  check(Array.isArray(source.mapping) && source.mapping.length === expectedCount && unique(source.mapping.map(o=>o.offer_id)) && same(sorted(source.mapping.map(o=>o.offer_id)),sorted([...originals.keys()])), 'Payment mapping must preserve every offer exactly once.');
  const catalog = new Map(registry.offers.map(o=>[o.id,o])), proposals = new Map(source.mapping.map(o=>[o.offer_id,o]));
  const legacy = sourceFiles.flatMap(f=>Object.entries(f.content.proposed_legacy_alias_map || {}));
  const legacyMap = new Map(legacy), diagnostics = [], counts = {}, normalized = [];
  for (const item of source.mapping) {
    check(exact(item,fields) && ['offer_id','brand','name','source_status','billing','proposed_canonical_offer_id','payment_route','asset_status','source_file'].every(key=>text(item[key])), 'Malformed payment proposal.');
    check(routes.includes(item.payment_route), 'Unknown payment route.');
    check(item.live_checkout_enabled === false && ['legal_seller','stripe_live_product_id','stripe_live_price_id','stripe_test_product_id','stripe_test_price_id','tax_code'].every(key=>item[key]===null), 'Proposal cannot assign a seller, tax code or provider object.');
    const original = originals.get(item.offer_id), current = catalog.get(item.offer_id);
    check(item.source_file === original.fileName && item.price_usd === original.offer.price_usd && item.billing === original.offer.billing && item.name === original.offer.name, 'Original price, billing, name or source changed.');
    const originalComponents = original.offer.component_offer_ids || [];
    check(Array.isArray(item.component_offer_ids) && unique(item.component_offer_ids) && same(sorted(item.component_offer_ids),sorted(originalComponents)) && item.component_offer_ids.every(id=>catalog.has(id)), 'Canonical component graph changed.');
    const currentCanonical = current.canonicalOfferId || current.id;
    const routingChanged = item.proposed_canonical_offer_id !== currentCanonical;
    check(catalog.has(item.proposed_canonical_offer_id), 'Unresolved canonical proposal.');
    check(!routingChanged || legacyMap.get(item.offer_id) === item.proposed_canonical_offer_id, 'Unapproved routing change is not in the original proposal map.');
    check(item.source_status === original.offer.status || (routingChanged && item.source_status === 'referral'), 'Unexpected source status change.');
    if (routingChanged) diagnostics.push({ id:item.offer_id, originalSourceStatus:original.offer.status, proposedStatus:item.source_status, currentCanonicalOfferId:currentCanonical, proposedCanonicalOfferId:item.proposed_canonical_offer_id, applied:false, approvalRequired:true });
    const seen = new Set([item.offer_id]); let target = item.proposed_canonical_offer_id;
    while (target !== proposals.get(target)?.proposed_canonical_offer_id) {
      check(!seen.has(target) && proposals.has(target), 'Cyclic or missing canonical proposal.'); seen.add(target); target=proposals.get(target).proposed_canonical_offer_id;
    }
    check(proposals.has(target) && (target === item.offer_id || !seen.has(target)), 'Cyclic canonical proposal.');
    counts[item.payment_route] = (counts[item.payment_route] || 0)+1;
    normalized.push({ offerId:item.offer_id, originalSourceStatus:original.offer.status, currentStatus:current.status, sourcePrice:original.offer.price_usd, currentCanonicalOfferId:currentCanonical, proposedCanonicalOfferId:item.proposed_canonical_offer_id, proposedRoute:item.payment_route, effectiveRoute:current.status==='hold'?'Hold — no checkout':item.payment_route, componentOfferIds:[...originalComponents], publicationApproved:false, checkoutEnabled:false, legalSellerVerified:false, providerConfigured:false, approvalRequired:true });
  }
  check(record(source.route_counts) && same(sorted(Object.keys(source.route_counts)),sorted(Object.keys(counts))) && Object.keys(counts).every(key=>source.route_counts[key]===counts[key]), 'Declared route counts differ from actual mappings.');
  return { normalized:{ schemaVersion:1, version:source.version, status:'configuration-proposal-only', mappings:normalized, diagnostics, activationEnabled:false }, report:{ result:'PASS', offerCount:expectedCount, newOffers:0, sourceFilesVerified:6, proposedRouteCounts:counts, unappliedRoutingChanges:diagnostics, preservedHoldCount:registry.offers.filter(o=>o.status==='hold').length, checkoutEnabled:false, providersConfigured:0, publicOffers:0 }, publicProjection:{offers:[],checkoutEnabled:false} };
}
