/** Explicit adapter for the four original Workstream 02 owner-review registries.
 * Source records stay private. A launch planning label is never publication approval.
 */
const rootFields = ['version', 'status', 'seller_display_name', 'legal_contracting_entity', 'routing_note', 'offers'];
const commonFields = ['id', 'category', 'name', 'price_usd', 'billing', 'delivery_hours_estimate', 'turnaround', 'scope', 'exclusions', 'status', 'suggested_routing', 'currency', 'live_checkout_enabled', 'public_status', 'cta', 'price_is_proposed'];
const enterpriseFields = ['revenue_type', 'component_offer_ids', 'estimated_nonlabor_direct_cost_usd', 'release_gate', 'legal_contracting_entity', 'accounting_note'];
const agencyFields = ['related_offer_ids', 'canonical_offer_id'];
const ownerPrefixes = { HELENA: 'H', DARIN: 'D', TEE: 'E', TEA: 'A' };
const sourceStates = ['launch', 'pilot', 'inquiry', 'referral', 'hold'];
const billingKinds = { fixed: 'fixed', from: 'from', monthly: 'recurring', annual: 'recurring', session: 'fixed', per_participant: 'fixed', quote: 'quote', variable: 'commission' };
const intervals = { monthly: 'month', annual: 'year', session: 'session', per_participant: 'participant' };
const categories = {
  HELENA: { Research: 'research-communication', Editorial: 'research-communication', Communications: 'research-communication', 'Grant research': 'research-communication', 'Learning design': 'institutional-training', Speaking: 'institutional-training', 'Administrative systems': 'general', 'Payroll support': 'general', 'Marketing support': 'research-communication', Coaching: 'research-communication' },
  DARIN: { Operations: 'operations-sports', 'Team systems': 'operations-sports', 'Sports administration': 'operations-sports', 'Project coordination': 'operations-sports', 'Business development': 'operations-sports', 'Management reporting': 'operations-sports', 'Leadership education': 'institutional-training', 'Facilities administration': 'operations-sports', 'Educational coaching': 'operations-sports' },
  TEE: { Partnerships: 'partnership', Sponsorships: 'sponsorship', 'Cross-brand packages': 'general', 'Project Studio': 'general', 'Resource licensing': 'digital-resources', 'Referral and affiliate channels': 'partnership' },
  TEA: { 'Household education': 'educational-resources', 'Entrepreneurship education': 'educational-resources', 'Business administration': 'educational-resources', 'Institutional education': 'institutional-training', 'Payroll education': 'educational-resources', 'Original resource licensing': 'digital-resources', 'Resource and referral channels': 'educational-resources' },
};
const exactKeys = (value, fields) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
const nonempty = value => typeof value === 'string' && value.trim().length > 0;

export function adaptOriginalRegistry(parsed, expected) {
  if (!expected.sourceVersion || !exactKeys(parsed, rootFields) || parsed.version !== expected.sourceVersion || !Array.isArray(parsed.offers)) throw new Error(`Source adapter required for ${expected.fileName}; unrecognized original format or revision.`);
  if (!/do not publish/i.test(parsed.status) || !/UNCONFIRMED/.test(parsed.legal_contracting_entity) || !nonempty(parsed.seller_display_name) || !nonempty(parsed.routing_note)) throw new Error('Original review/contracting gates changed; explicit adapter review is required.');
  const fields = [...commonFields, ...(['TEE', 'TEA'].includes(expected.ownerBrand) ? enterpriseFields : []), ...(expected.ownerBrand === 'TEA' ? agencyFields : [])];
  const offers = parsed.offers.map(item => {
    if (!exactKeys(item, fields)) throw new Error(`Original offer has unknown or missing fields in ${expected.fileName}.`);
    if (!new RegExp(`^${ownerPrefixes[expected.ownerBrand]}-[A-Z0-9]{2,16}-[0-9]{2,4}$`).test(item.id) || !Object.hasOwn(categories[expected.ownerBrand], item.category)) throw new Error('Original identifier or category does not match the source owner.');
    if (!sourceStates.includes(item.status) || item.public_status !== 'draft' || item.live_checkout_enabled !== false || item.price_is_proposed !== true || item.currency !== 'USD') throw new Error('Original status, pricing or checkout gates changed; no publication approval is inferred.');
    if (![item.name, item.turnaround, item.scope, item.exclusions, item.suggested_routing, item.cta].every(nonempty) || (item.delivery_hours_estimate !== null && (!Number.isFinite(item.delivery_hours_estimate) || item.delivery_hours_estimate < 0))) throw new Error('Original scope, turnaround or effort is invalid.');
    if (!Object.hasOwn(billingKinds, item.billing)) throw new Error('Original billing basis is unsupported.');
    const unpriced = ['quote', 'variable'].includes(item.billing);
    if (unpriced ? item.price_usd !== null : typeof item.price_usd !== 'number' || item.price_usd < 0 || !Number.isSafeInteger(item.price_usd * 100)) throw new Error('Original price cannot be converted exactly to minor units.');
    if (item.component_offer_ids !== undefined && (!Array.isArray(item.component_offer_ids) || item.component_offer_ids.some(id => typeof id !== 'string'))) throw new Error('Original component identifiers are invalid.');
    const price = { currency: item.currency, kind: item.price_usd === 0 ? 'free' : billingKinds[item.billing], amountMinor: unpriced ? null : item.price_usd * 100, interval: intervals[item.billing] ?? null, sourceText: `Proposed USD ${item.price_usd === null ? 'amount unspecified' : String(item.price_usd)} (${item.billing}); owner review required.` };
    return {
      id: item.id, ownerBrand: expected.ownerBrand, serviceId: categories[expected.ownerBrand][item.category],
      title: item.name, summary: item.scope, scope: [item.scope], exclusions: [item.exclusions], turnaround: item.turnaround,
      price, status: item.status === 'hold' ? 'hold' : 'draft',
      publication: { previewApproved: false, publicApproved: false, checkoutApproved: false },
      contractingEntityKey: null,
      // An ID reference supplies neither a quantity nor an allocation. Resolve owner after all files load.
      bundleComponents: (item.component_offer_ids ?? []).map(offerId => ({ offerId, quantity: null, deliveryBrand: null })),
      canonicalOfferId: item.canonical_offer_id ?? null, relatedOfferIds: item.related_offer_ids ?? [],
      ...(item.revenue_type ? { revenueType: item.revenue_type } : {}),
      flagship: false,
    };
  });
  return { offers, sourceVersion: parsed.version, sourceStatus: parsed.status, records: parsed.offers };
}
