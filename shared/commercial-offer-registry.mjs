/** Pure, dependency-free commercial catalog validation. No prices or IDs are inferred. */
export const offerOwnerBrands = Object.freeze(['HELENA', 'DARIN', 'TEE', 'TEA', 'EPDG']);
export const offerServiceIds = Object.freeze(['general', 'research-communication', 'operations-sports', 'institutional-training', 'educational-resources', 'partnership', 'sponsorship', 'digital-resources']);
const offerStatuses = ['draft', 'hold', 'inquiry-only', 'approved'];
const priceKinds = ['fixed', 'from', 'recurring', 'quote', 'free', 'commission'];
const intervals = [null, 'month', 'year', 'session', 'hour', 'participant'];
const revenueTypes = ['non_revenue', 'proposed_external_order', 'direct_service', 'sponsorship', 'bundle', 'quote_only', 'license', 'referral', 'affiliate', 'alias', 'existing_registration', 'digital_product'];
const idPattern = /^(?:[A-Z][A-Z0-9]{0,7}-[A-Z0-9]{2,16}|F-[HDP])-[0-9]{2,4}$/;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, max) => typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/u.test(value);
const keys = (value, expected) => record(value) && Object.keys(value).every(key => expected.includes(key)) && expected.every(key => Object.hasOwn(value, key));

/** Validate the full private candidate before creating any browser/server projection. */
export function validateOfferRegistry(registry, { expectedOfferCount = null } = {}) {
  const errors = [];
  if (!keys(registry, ['schemaVersion', 'registryVersion', 'offers'])) return { valid: false, errors: ['registry: expected schemaVersion, registryVersion and offers only'] };
  if (registry.schemaVersion !== 1) errors.push('schemaVersion: unsupported version');
  if (!text(registry.registryVersion, 100) || !/^[a-zA-Z0-9._-]+$/.test(registry.registryVersion)) errors.push('registryVersion: invalid version');
  if (!Array.isArray(registry.offers) || registry.offers.length > 5000) return { valid: false, errors: [...errors, 'offers: expected bounded array'] };
  if (expectedOfferCount !== null && (!Number.isSafeInteger(expectedOfferCount) || registry.offers.length !== expectedOfferCount)) errors.push('offers: expected source count does not match');
  const byId = new Map();
  const fields = ['id', 'ownerBrand', 'serviceId', 'title', 'summary', 'scope', 'exclusions', 'turnaround', 'price', 'status', 'publication', 'contractingEntityKey', 'bundleComponents', 'source', 'flagship'];
  registry.offers.forEach((offer, index) => {
    const at = `offers[${index}]`;
    const optional = ['canonicalOfferId', 'relatedOfferIds', 'revenueType', 'existingPublicCatalog'];
    if (!record(offer) || fields.some(field => !Object.hasOwn(offer, field)) || Object.keys(offer).some(field => ![...fields, ...optional].includes(field))) { errors.push(`${at}: unknown or missing fields`); return; }
    if (typeof offer.id !== 'string' || !idPattern.test(offer.id)) errors.push(`${at}.id: invalid identifier`);
    else if (byId.has(offer.id)) errors.push(`${at}.id: duplicate identifier`);
    else byId.set(offer.id, offer);
    if (!offerOwnerBrands.includes(offer.ownerBrand)) errors.push(`${at}.ownerBrand: unsupported brand`);
    if (!offerServiceIds.includes(offer.serviceId)) errors.push(`${at}.serviceId: unsupported service`);
    for (const [field, max] of [['title', 160], ['summary', 1200]]) if (!text(offer[field], max)) errors.push(`${at}.${field}: invalid text`);
    for (const field of ['scope', 'exclusions']) {
      if (!Array.isArray(offer[field]) || offer[field].length < 1 || offer[field].length > 30 || offer[field].some(item => !text(item, 1600))) errors.push(`${at}.${field}: expected bounded source text`);
    }
    if (offer.turnaround !== null && !text(offer.turnaround, 300)) errors.push(`${at}.turnaround: invalid source text`);
    if (!offerStatuses.includes(offer.status)) errors.push(`${at}.status: unsupported status`);
    if (typeof offer.flagship !== 'boolean') errors.push(`${at}.flagship: expected boolean`);
    if (offer.canonicalOfferId !== undefined && offer.canonicalOfferId !== null && (typeof offer.canonicalOfferId !== 'string' || !idPattern.test(offer.canonicalOfferId))) errors.push(`${at}.canonicalOfferId: invalid identifier`);
    if (offer.relatedOfferIds !== undefined && (!Array.isArray(offer.relatedOfferIds) || offer.relatedOfferIds.length > 40 || offer.relatedOfferIds.some(id => typeof id !== 'string' || !idPattern.test(id)) || new Set(offer.relatedOfferIds).size !== offer.relatedOfferIds.length)) errors.push(`${at}.relatedOfferIds: invalid references`);
    if (offer.revenueType !== undefined && !revenueTypes.includes(offer.revenueType)) errors.push(`${at}.revenueType: unsupported source classification`);
    if (offer.existingPublicCatalog !== undefined && typeof offer.existingPublicCatalog !== 'boolean') errors.push(`${at}.existingPublicCatalog: expected boolean`);
    if (offer.revenueType === 'existing_registration' && offer.existingPublicCatalog !== true) errors.push(`${at}: existing registrations require the separate public-program reference flag`);
    if (offer.existingPublicCatalog === true && (offer.canonicalOfferId || offer.bundleComponents?.length || !['non_revenue', 'existing_registration'].includes(offer.revenueType))) errors.push(`${at}: existing program references cannot become commercial bundles or aliases`);
    if ((offer.revenueType === 'alias') !== Boolean(offer.canonicalOfferId)) errors.push(`${at}: aliases require a canonical reference and cannot be independent revenue offers`);
    if (offer.canonicalOfferId && offer.bundleComponents?.length) errors.push(`${at}: aliases cannot also contain bundle components`);
    if (offer.contractingEntityKey !== null && (typeof offer.contractingEntityKey !== 'string' || !/^[a-z][a-z0-9-]{1,79}$/.test(offer.contractingEntityKey))) errors.push(`${at}.contractingEntityKey: invalid configuration key`);
    if (!keys(offer.publication, ['previewApproved', 'publicApproved', 'checkoutApproved']) || Object.values(offer.publication).some(value => typeof value !== 'boolean')) errors.push(`${at}.publication: explicit approval flags required`);
    else {
      if (offer.publication.checkoutApproved !== false) errors.push(`${at}.publication: checkout is not enabled by this schema release`);
      if (['hold', 'draft'].includes(offer.status) && (offer.publication.previewApproved || offer.publication.publicApproved)) errors.push(`${at}.publication: held and draft offers cannot be published`);
      if (offer.publication.publicApproved && !offer.publication.previewApproved) errors.push(`${at}.publication: public approval requires preview review`);
    }
    if (!keys(offer.price, ['currency', 'kind', 'amountMinor', 'interval', 'sourceText'])) errors.push(`${at}.price: unknown or missing fields`);
    else {
      const price = offer.price;
      if (typeof price.currency !== 'string' || !/^[A-Z]{3}$/.test(price.currency) || !priceKinds.includes(price.kind) || !intervals.includes(price.interval) || !text(price.sourceText, 500)) errors.push(`${at}.price: invalid source pricing`);
      if (['fixed', 'from', 'recurring'].includes(price.kind) && (!Number.isSafeInteger(price.amountMinor) || price.amountMinor < 1 || price.amountMinor > 1000000000)) errors.push(`${at}.price.amountMinor: positive minor-unit amount required`);
      if (price.kind === 'free' && price.amountMinor !== 0) errors.push(`${at}.price.amountMinor: free must be zero`);
      if (['quote', 'commission'].includes(price.kind) && price.amountMinor !== null) errors.push(`${at}.price.amountMinor: no invented quote or commission amount`);
      if (price.kind === 'recurring' && !['month', 'year'].includes(price.interval)) errors.push(`${at}.price.interval: recurring interval required`);
      if (price.kind !== 'recurring' && ['month', 'year'].includes(price.interval)) errors.push(`${at}.price.interval: recurring price kind required`);
    }
    if (!keys(offer.source, ['fileName', 'sha256', 'recordId']) || !text(offer.source.fileName, 180) || !/^[A-Za-z0-9_.-]+\.json$/.test(offer.source.fileName) || !/^[a-f0-9]{64}$/.test(offer.source.sha256) || offer.source.recordId !== offer.id) errors.push(`${at}.source: verified filename, hash and original identifier required`);
    if (!Array.isArray(offer.bundleComponents) || offer.bundleComponents.length > 40) errors.push(`${at}.bundleComponents: expected bounded array`);
    else {
      const componentIds = new Set();
      offer.bundleComponents.forEach((component, ci) => {
        if (!keys(component, ['offerId', 'quantity', 'deliveryBrand']) || !idPattern.test(component.offerId) || (component.quantity !== null && (!Number.isSafeInteger(component.quantity) || component.quantity < 1 || component.quantity > 100)) || !offerOwnerBrands.includes(component.deliveryBrand)) errors.push(`${at}.bundleComponents[${ci}]: invalid component`);
        else if (componentIds.has(component.offerId)) errors.push(`${at}.bundleComponents[${ci}]: duplicate component`);
        else componentIds.add(component.offerId);
      });
    }
  });
  for (const [id, offer] of byId) {
    for (const component of Array.isArray(offer.bundleComponents) ? offer.bundleComponents : []) {
      if (!byId.has(component?.offerId)) errors.push(`${id}.bundleComponents: unresolved identifier`);
      if (component?.offerId === id) errors.push(`${id}.bundleComponents: self-reference`);
      if (byId.has(component?.offerId) && byId.get(component.offerId).ownerBrand !== component.deliveryBrand) errors.push(`${id}.bundleComponents: delivery brand differs from canonical source`);
    }
    for (const reference of [...(Array.isArray(offer.relatedOfferIds) ? offer.relatedOfferIds : []), ...(offer.canonicalOfferId ? [offer.canonicalOfferId] : [])]) {
      if (!byId.has(reference)) errors.push(`${id}: unresolved related or canonical identifier`);
      if (reference === id) errors.push(`${id}: self-reference`);
    }
    if (offer.canonicalOfferId && byId.has(offer.canonicalOfferId)) {
      const canonical = byId.get(offer.canonicalOfferId);
      if (canonical.canonicalOfferId) errors.push(`${id}: alias chains are not allowed`);
      if (['currency', 'kind', 'amountMinor', 'interval'].some(field => offer.price?.[field] !== canonical.price?.[field])) errors.push(`${id}: alias price must match the canonical offer`);
    }
    if (offer.revenueType === 'non_revenue' && (offer.price?.kind !== 'free' || offer.price?.amountMinor !== 0)) errors.push(`${id}: non-revenue resources cannot have a checkout price`);
  }
  const visited = new Set();
  const active = new Set();
  function visit(id) {
    if (active.has(id)) { errors.push(`${id}.bundleComponents: cycle`); return; }
    if (visited.has(id) || !byId.has(id)) return;
    active.add(id);
    const components = byId.get(id).bundleComponents;
    for (const component of Array.isArray(components) ? components : []) visit(component?.offerId);
    if (byId.get(id).canonicalOfferId) visit(byId.get(id).canonicalOfferId);
    active.delete(id);
    visited.add(id);
  }
  for (const id of byId.keys()) visit(id);
  return { valid: errors.length === 0, errors };
}

/** Held/draft records and bundles depending on them never enter a public artifact. */
export function projectOfferRegistry(registry, { preview = false } = {}) {
  const validation = validateOfferRegistry(registry);
  if (!validation.valid) throw new Error(`Commercial registry invalid: ${validation.errors.join('; ')}`);
  const offers = new Map(registry.offers.map(offer => [offer.id, offer]));
  const eligible = new Map();
  function include(id) {
    if (eligible.has(id)) return eligible.get(id);
    const offer = offers.get(id);
    const allowed = offer.existingPublicCatalog !== true && offer.revenueType !== 'existing_registration' && ['approved', 'inquiry-only'].includes(offer.status) && (preview ? offer.publication.previewApproved : offer.publication.publicApproved) && offer.bundleComponents.every(component => include(component.offerId)) && (!offer.canonicalOfferId || include(offer.canonicalOfferId));
    eligible.set(id, allowed);
    return allowed;
  }
  const projected = structuredClone({ ...registry, offers: registry.offers.filter(offer => include(offer.id)) });
  // Related offerings are discovery references, not delivery dependencies. Do not leak withheld IDs.
  for (const offer of projected.offers) if (offer.relatedOfferIds) offer.relatedOfferIds = offer.relatedOfferIds.filter(id => include(id));
  return projected;
}

export function getInquiryOffer(registry, id, options = {}) {
  if (typeof id !== 'string' || !idPattern.test(id) || !validateOfferRegistry(registry).valid) return null;
  const projected = projectOfferRegistry(registry, options);
  const selected = projected.offers.find(offer => offer.id === id);
  return (selected?.canonicalOfferId ? projected.offers.find(offer => offer.id === selected.canonicalOfferId) : selected) ?? null;
}

/** Customer price is always the bundle parent's price. Components describe delivery only. */
export function offerDeliveryComponents(registry, id, options = {}) {
  const parent = getInquiryOffer(registry, id, options);
  if (!parent) return [];
  return parent.bundleComponents.map(component => ({ ...component, externalRevenue: false }));
}
