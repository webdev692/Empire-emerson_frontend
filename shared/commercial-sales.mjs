import { projectOfferRegistry, validateOfferRegistry, offerOwnerBrands, offerServiceIds } from './commercial-offer-registry.mjs';

const text = (value, max) => typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= max && !/[<>\u0000-\u001f]/u.test(value);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value, fields) => record(value) && Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
const pricingKinds = ['all', 'free', 'priced', 'quote'];
const priceGroup = offer => offer.price.kind === 'free' ? 'free' : ['quote', 'commission'].includes(offer.price.kind) ? 'quote' : 'priced';

/** Public release approval is required even on a development preview. Aliases and
 * existing class tiers never become additional catalog listings or checkout. */
export function selectCatalogOffers(registry, filters = {}) {
  if (!record(filters) || Object.keys(filters).some(key => !['ownerBrand', 'serviceId', 'pricing', 'flagship'].includes(key))) return [];
  const { ownerBrand, serviceId, pricing = 'all', flagship = false } = filters;
  if ((ownerBrand !== undefined && !offerOwnerBrands.includes(ownerBrand)) || (serviceId !== undefined && !offerServiceIds.includes(serviceId)) || !pricingKinds.includes(pricing) || typeof flagship !== 'boolean' || !validateOfferRegistry(registry).valid) return [];
  return projectOfferRegistry(registry).offers.filter(offer => !offer.canonicalOfferId && !['alias', 'existing_registration'].includes(offer.revenueType) && (!ownerBrand || offer.ownerBrand === ownerBrand) && (!serviceId || offer.serviceId === serviceId) && (!flagship || offer.flagship) && (pricing === 'all' || priceGroup(offer) === pricing));
}

/** Only independently approved, customer-safe collateral belongs in the public
 * manifest. Private owner-review source files are never imported here. */
export function visibleSalesCollateral(registry, entries, { offerId } = {}) {
  if (!Array.isArray(entries) || entries.length > 100 || (offerId !== undefined && typeof offerId !== 'string')) return [];
  const released = new Set(selectCatalogOffers(registry).map(offer => offer.id));
  const counts = new Map();
  for (const entry of entries) if (record(entry) && typeof entry.id === 'string') counts.set(entry.id, (counts.get(entry.id) || 0) + 1);
  return entries.filter(entry => {
    if (!exact(entry, ['id', 'title', 'kind', 'audience', 'status', 'version', 'sha256', 'destination', 'offerIds', 'approval'])) return false;
    if (!/^[a-z][a-z0-9-]{0,79}$/.test(entry.id) || counts.get(entry.id) !== 1 || !text(entry.title, 160) || !['catalog', 'brochure', 'prospectus', 'presentation'].includes(entry.kind) || entry.audience !== 'customer' || entry.status !== 'released') return false;
    if (typeof entry.version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(entry.version) || typeof entry.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256)) return false;
    if (!Array.isArray(entry.offerIds) || !entry.offerIds.length || entry.offerIds.length > 119 || new Set(entry.offerIds).size !== entry.offerIds.length || entry.offerIds.some(id => typeof id !== 'string' || !released.has(id))) return false;
    const pdf = `/commercial-collateral/${entry.id}/${entry.version}/${entry.sha256}.pdf`;
    const deck = `/commercial-collateral/${entry.id}/${entry.version}/${entry.sha256}.pptx`;
    if (entry.destination !== pdf && !(entry.kind === 'presentation' && entry.destination === deck)) return false;
    const approval = entry.approval;
    if (!exact(approval, ['version', 'sha256', 'destination', 'offerIds', 'registryVersion', 'publicationApproved', 'rightsApproved', 'accessibilityReviewed', 'identityApproved'])) return false;
    if (approval.version !== entry.version || approval.sha256 !== entry.sha256 || approval.destination !== entry.destination || approval.registryVersion !== registry.registryVersion || JSON.stringify(approval.offerIds) !== JSON.stringify(entry.offerIds)) return false;
    if (['publicationApproved', 'rightsApproved', 'accessibilityReviewed', 'identityApproved'].some(flag => approval[flag] !== true)) return false;
    return offerId === undefined || entry.offerIds.includes(offerId);
  });
}
