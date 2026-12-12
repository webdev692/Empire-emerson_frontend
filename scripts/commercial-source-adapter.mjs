/** Explicit adapter for the five original Workstream 02 owner-review registries.
 * Source records stay private. A launch planning label is never publication approval.
 */
const rootFields = ['version', 'status', 'seller_display_name', 'legal_contracting_entity', 'routing_note', 'offers'];
const commonFields = ['id', 'category', 'name', 'price_usd', 'billing', 'delivery_hours_estimate', 'turnaround', 'scope', 'exclusions', 'status', 'suggested_routing', 'currency', 'live_checkout_enabled', 'public_status', 'cta', 'price_is_proposed'];
const enterpriseFields = ['revenue_type', 'component_offer_ids', 'estimated_nonlabor_direct_cost_usd', 'release_gate', 'legal_contracting_entity', 'accounting_note'];
const agencyFields = ['related_offer_ids', 'canonical_offer_id'];
const epdgRootFields = ['proposed_legacy_alias_map', 'legacy_alias_map_requires_approval', 'existing_class_routes'];
const classFields = ['class_reference', 'offer_id', 'day', 'time_et', 'title', 'advertised_base_usd', 'duration_minutes', 'source_url', 'eventbrite_event_id', 'route_rule', 'special_hold'];
const ownerPrefixes = { HELENA: 'H', DARIN: 'D', TEE: 'E', TEA: 'A', EPDG: 'P' };
const sourceStates = ['launch', 'pilot', 'inquiry', 'referral', 'hold'];
const billingKinds = { fixed: 'fixed', from: 'from', monthly: 'recurring', annual: 'recurring', session: 'fixed', per_participant: 'fixed', quote: 'quote', variable: 'commission' };
const intervals = { monthly: 'month', annual: 'year', session: 'session', per_participant: 'participant' };
const categories = {
  HELENA: { Research: 'research-communication', Editorial: 'research-communication', Communications: 'research-communication', 'Grant research': 'research-communication', 'Learning design': 'institutional-training', Speaking: 'institutional-training', 'Administrative systems': 'general', 'Payroll support': 'general', 'Marketing support': 'research-communication', Coaching: 'research-communication' },
  DARIN: { Operations: 'operations-sports', 'Team systems': 'operations-sports', 'Sports administration': 'operations-sports', 'Project coordination': 'operations-sports', 'Business development': 'operations-sports', 'Management reporting': 'operations-sports', 'Leadership education': 'institutional-training', 'Facilities administration': 'operations-sports', 'Educational coaching': 'operations-sports' },
  TEE: { Partnerships: 'partnership', Sponsorships: 'sponsorship', 'Cross-brand packages': 'general', 'Project Studio': 'general', 'Resource licensing': 'digital-resources', 'Referral and affiliate channels': 'partnership' },
  TEA: { 'Household education': 'educational-resources', 'Entrepreneurship education': 'educational-resources', 'Business administration': 'educational-resources', 'Institutional education': 'institutional-training', 'Payroll education': 'educational-resources', 'Original resource licensing': 'digital-resources', 'Resource and referral channels': 'educational-resources' },
  EPDG: { 'Existing individual education': 'institutional-training', 'Institutional training': 'institutional-training', 'Specialty learning pathways': 'institutional-training', 'Curriculum development': 'institutional-training', 'Digital courses and curriculum licensing': 'digital-resources', 'Recurring institutional support': 'institutional-training', 'Sponsored accessible learning': 'sponsorship' },
};
const exactKeys = (value, fields) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
const nonempty = value => typeof value === 'string' && value.trim().length > 0;

export function adaptOriginalRegistry(parsed, expected) {
  const epdg = expected.ownerBrand === 'EPDG';
  if (!expected.sourceVersion || !exactKeys(parsed, [...rootFields, ...(epdg ? epdgRootFields : [])]) || parsed.version !== expected.sourceVersion || !Array.isArray(parsed.offers)) throw new Error(`Source adapter required for ${expected.fileName}; unrecognized original format or revision.`);
  const reviewGate = epdg ? parsed.status === 'Owner review only; existing public schedule preserved; no new public publication, intake or checkout' : /do not publish/i.test(parsed.status);
  if (!reviewGate || !/UNCONFIRMED/.test(parsed.legal_contracting_entity) || !nonempty(parsed.seller_display_name) || !nonempty(parsed.routing_note)) throw new Error('Original review/contracting gates changed; explicit adapter review is required.');
  if (epdg && (parsed.legacy_alias_map_requires_approval !== true || !parsed.proposed_legacy_alias_map || typeof parsed.proposed_legacy_alias_map !== 'object' || Array.isArray(parsed.proposed_legacy_alias_map) || Object.entries(parsed.proposed_legacy_alias_map).some(([from, to]) => !/^[A-Z]-[A-Z0-9]{2,16}-[0-9]{2,4}$/.test(from) || typeof to !== 'string' || !/^P-[A-Z0-9]{2,16}-[0-9]{2,4}$/.test(to)))) throw new Error('Proposed legacy normalization must remain an explicit approval-required diagnostic.');
  const fields = [...commonFields, ...(['TEE', 'TEA', 'EPDG'].includes(expected.ownerBrand) ? enterpriseFields : []), ...(['TEA', 'EPDG'].includes(expected.ownerBrand) ? agencyFields : []), ...(epdg ? ['existing_public_catalog'] : [])];
  const offers = parsed.offers.map(item => {
    if (!exactKeys(item, fields)) throw new Error(`Original offer has unknown or missing fields in ${expected.fileName}.`);
    if (!new RegExp(`^${ownerPrefixes[expected.ownerBrand]}-[A-Z0-9]{2,16}-[0-9]{2,4}$`).test(item.id) || !Object.hasOwn(categories[expected.ownerBrand], item.category)) throw new Error('Original identifier or category does not match the source owner.');
    const existingClass = epdg && item.existing_public_catalog === true;
    if (epdg && (typeof item.existing_public_catalog !== 'boolean' || (item.category === 'Existing individual education') !== existingClass)) throw new Error('Existing class reference classification is inconsistent.');
    if (!sourceStates.includes(item.status) || item.public_status !== 'draft' || item.live_checkout_enabled !== false || item.price_is_proposed !== !existingClass || item.currency !== 'USD') throw new Error('Original status, pricing or checkout gates changed; no publication approval is inferred.');
    if (existingClass && (item.billing !== 'per_participant' || ![0, 10, 20].includes(item.price_usd) || item.revenue_type !== (item.price_usd === 0 ? 'non_revenue' : 'existing_registration') || item.canonical_offer_id !== null || !Array.isArray(item.component_offer_ids) || item.component_offer_ids.length !== 0)) throw new Error('Existing class tiers are registration references, never new commercial orders.');
    if (![item.name, item.turnaround, item.scope, item.exclusions, item.suggested_routing, item.cta].every(nonempty) || (item.delivery_hours_estimate !== null && (!Number.isFinite(item.delivery_hours_estimate) || item.delivery_hours_estimate < 0))) throw new Error('Original scope, turnaround or effort is invalid.');
    if (!Object.hasOwn(billingKinds, item.billing)) throw new Error('Original billing basis is unsupported.');
    const unpriced = ['quote', 'variable'].includes(item.billing);
    if (unpriced ? item.price_usd !== null : typeof item.price_usd !== 'number' || item.price_usd < 0 || !Number.isSafeInteger(item.price_usd * 100)) throw new Error('Original price cannot be converted exactly to minor units.');
    if (item.component_offer_ids !== undefined && (!Array.isArray(item.component_offer_ids) || item.component_offer_ids.some(id => typeof id !== 'string'))) throw new Error('Original component identifiers are invalid.');
    const price = { currency: item.currency, kind: item.price_usd === 0 ? 'free' : billingKinds[item.billing], amountMinor: unpriced ? null : item.price_usd * 100, interval: intervals[item.billing] ?? null, sourceText: existingClass ? `Existing class tier USD ${item.price_usd} (${item.billing}); use the existing registration route.` : `Proposed USD ${item.price_usd === null ? 'amount unspecified' : String(item.price_usd)} (${item.billing}); owner review required.` };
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
      ...(epdg ? { existingPublicCatalog: existingClass } : {}),
      flagship: false,
    };
  });
  if (epdg) {
    const classes = parsed.existing_class_routes;
    if (!Array.isArray(classes) || classes.length !== 21 || new Set(classes.map(item => item.class_reference)).size !== 21) throw new Error('The existing 21-class map is separate required metadata, not additional offers.');
    for (const item of classes) {
      const offer = offers.find(offer => offer.id === item.offer_id);
      if (!exactKeys(item, classFields) || !/^EPDG-CLASS-\d{2}$/.test(item.class_reference) || !['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].includes(item.day) || ![item.time_et, item.title, item.route_rule].every(nonempty) || item.duration_minutes !== ({ 0: 60, 10: 90, 20: 120 })[item.advertised_base_usd] || item.source_url !== 'https://emersonprofessionaldevelopment.netlify.app/classes/' || item.eventbrite_event_id !== null || (item.special_hold !== null && !nonempty(item.special_hold)) || !offer?.existingPublicCatalog || offer.price.amountMinor !== item.advertised_base_usd * 100) throw new Error('Existing class reference, price tier or registration boundary is invalid.');
    }
    if ([0, 10, 20].some(tier => classes.filter(item => item.advertised_base_usd === tier).length !== 7) || offers.filter(offer => offer.existingPublicCatalog).length !== 3 || classes.reduce((minutes, item) => minutes + item.duration_minutes, 0) !== 1890) throw new Error('Existing classes require seven references in each of three preserved price tiers and 1,890 scheduled minutes.');
  }
  return { offers, sourceVersion: parsed.version, sourceStatus: parsed.status, records: parsed.offers, metadata: epdg ? { proposedLegacyAliases: parsed.proposed_legacy_alias_map, normalizationRequiresApproval: true, existingClassRoutes: parsed.existing_class_routes } : null };
}
