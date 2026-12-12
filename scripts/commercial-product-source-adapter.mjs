/** Batch F's original product metadata is private input, never a browser catalog. */
const rootFields = ['version', 'status', 'seller_display_name', 'legal_contracting_entity', 'routing_note', 'offers', 'existing_offer_asset_mappings', 'product_assets', 'bundle_rules', 'internal_only_materials', 'validation'];
const offerFields = ['id', 'name', 'category', 'price_usd', 'billing', 'delivery_hours_estimate', 'turnaround', 'scope', 'exclusions', 'status', 'suggested_routing', 'currency', 'live_checkout_enabled', 'public_status', 'cta', 'price_is_proposed', 'revenue_type', 'component_offer_ids', 'related_offer_ids', 'canonical_offer_id', 'release_gate', 'legal_contracting_entity', 'accounting_note'];
const productFields = ['id', 'brand', 'title', 'price', 'slug', 'audience', 'summary', 'upsell', 'package', 'hours', 'format', 'release', 'asset_status', 'public_status', 'live_checkout_enabled', 'currency', 'price_is_proposed', 'delivery', 'version', 'asset_files', 'proposed_license', 'package_sha256', 'package_bytes'];
const brands = { 'Lyric Helena Emerson': 'HELENA', 'Darin James': 'DARIN', 'The Emerson Agency LLC': 'TEA', 'Emerson Professional Development Group': 'EPDG', 'The Emerson Empire': 'TEE' };
const owners = { H: 'HELENA', D: 'DARIN', P: 'EPDG' };
const exact = (value, fields) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const id = value => typeof value === 'string' && /^(?:[A-Z][A-Z0-9]{0,7}-[A-Z0-9]{2,16}|F-[HDP])-[0-9]{2,4}$/.test(value);
const filename = value => typeof value === 'string' && /^[A-Za-z0-9_.-]{1,180}$/.test(value) && !value.includes('..');
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const byteSize = value => Number.isSafeInteger(value) && value > 0 && value <= 10485760;
const check = (condition, message) => { if (!condition) throw new Error(message); };

export function adaptProductRegistry(parsed, expected) {
  check(exact(parsed, rootFields) && parsed.version === expected.sourceVersion && parsed.status === 'Private product asset integration only; all new checkout disabled' && /^UNCONFIRMED/.test(parsed.legal_contracting_entity), 'Unrecognized product registry revision or changed private review gates.');
  check(Array.isArray(parsed.offers) && parsed.offers.length === 3 && Array.isArray(parsed.product_assets) && parsed.product_assets.length === 6 && Array.isArray(parsed.existing_offer_asset_mappings) && parsed.existing_offer_asset_mappings.length === 3, 'Product registry requires three new offers, three existing mappings and six private packages.');
  const offers = parsed.offers.map(item => {
    check(exact(item, offerFields), 'Unknown or missing product offer field.');
    const match = /^F-([HDP])-\d{2,4}$/.exec(item.id);
    check(match && item.category === 'Digital products' && item.status === 'hold' && item.public_status === 'draft' && item.live_checkout_enabled === false && item.price_is_proposed === true && item.currency === 'USD' && item.billing === 'fixed' && item.revenue_type === 'proposed_external_order', 'New product identifiers, holds or checkout gates changed.');
    check([item.name, item.scope, item.exclusions, item.turnaround, item.release_gate, item.accounting_note].every(nonempty) && item.canonical_offer_id === null && Array.isArray(item.component_offer_ids) && item.component_offer_ids.length === 0 && Array.isArray(item.related_offer_ids), 'New product scope or relationship metadata is invalid.');
    check(typeof item.price_usd === 'number' && item.price_usd > 0 && Number.isSafeInteger(item.price_usd * 100) && Number.isFinite(item.delivery_hours_estimate) && item.delivery_hours_estimate >= 0 && brands[item.suggested_routing] === owners[match[1]], 'New product price or source owner is invalid.');
    return { id: item.id, ownerBrand: owners[match[1]], serviceId: 'digital-resources', title: item.name, summary: item.scope, scope: [item.scope], exclusions: [item.exclusions], turnaround: item.turnaround, price: { currency: 'USD', kind: 'fixed', amountMinor: item.price_usd * 100, interval: null, sourceText: `Proposed USD ${item.price_usd} (fixed); owner review required.` }, status: 'hold', publication: { previewApproved: false, publicApproved: false, checkoutApproved: false }, contractingEntityKey: null, bundleComponents: [], canonicalOfferId: null, relatedOfferIds: item.related_offer_ids, revenueType: 'digital_product', flagship: false };
  });
  check(new Set(offers.map(offer => offer.ownerBrand)).size === 3, 'One new product reference per specified personal or education owner is required.');
  for (const mapping of parsed.existing_offer_asset_mappings) check(exact(mapping, ['offer_id', 'asset_product', 'asset_status', 'preserve_previous_status', 'canonical_offer_id', 'live_checkout_enabled']) && id(mapping.offer_id) && mapping.asset_product === mapping.offer_id && mapping.canonical_offer_id === mapping.offer_id && mapping.asset_status === 'owner_review_draft' && mapping.preserve_previous_status === true && mapping.live_checkout_enabled === false, 'Existing product attachments must preserve their canonical reference and prior readiness.');
  check(new Set(parsed.existing_offer_asset_mappings.map(mapping => mapping.offer_id)).size === 3, 'Duplicate existing product attachment.');
  for (const product of parsed.product_assets) {
    check(exact(product, productFields) && id(product.id) && brands[product.brand] && product.asset_status === 'owner_review_draft' && product.public_status === 'draft' && product.live_checkout_enabled === false && product.price_is_proposed === true && product.currency === 'USD' && product.version === '0.9.0', 'Product metadata changed source identity or review gates.');
    check(filename(product.package) && product.package.endsWith('.zip') && hash(product.package_sha256) && byteSize(product.package_bytes) && typeof product.price === 'number' && product.price >= 0 && Number.isSafeInteger(product.price * 100), 'Product package hash, size or price is invalid.');
    check(Array.isArray(product.asset_files) && product.asset_files.length > 0 && product.asset_files.length <= 50, 'Product file inventory is missing or oversized.');
    for (const file of product.asset_files) check(exact(file, ['filename', 'sha256', 'bytes']) && filename(file.filename) && /\.(?:pdf|xlsx|csv)$/.test(file.filename) && hash(file.sha256) && byteSize(file.bytes), 'Product file hash, size or format is invalid.');
    check(new Set(product.asset_files.map(file => file.filename.toLowerCase())).size === product.asset_files.length, 'Product file inventory is duplicated.');
  }
  check(new Set(parsed.product_assets.map(product => product.id)).size === 6, 'Duplicate product asset identifier.');
  check(parsed.bundle_rules && typeof parsed.bundle_rules === 'object' && !Array.isArray(parsed.bundle_rules), 'Private asset bundle rules required.');
  for (const [parent, rule] of Object.entries(parsed.bundle_rules)) check(id(parent) && exact(rule, ['included_asset_offer_ids', 'record_one_external_order', 'standalone_license_not_automatic', 'proposed_organization_user_limit', 'proposed_term_months']) && Array.isArray(rule.included_asset_offer_ids) && rule.included_asset_offer_ids.length > 0 && rule.included_asset_offer_ids.every(id) && new Set(rule.included_asset_offer_ids).size === rule.included_asset_offer_ids.length && !rule.included_asset_offer_ids.includes(parent) && rule.record_one_external_order === true && rule.standalone_license_not_automatic === true && Number.isSafeInteger(rule.proposed_organization_user_limit) && rule.proposed_organization_user_limit > 0 && Number.isSafeInteger(rule.proposed_term_months) && rule.proposed_term_months > 0, 'Asset bundle must preserve one external order and separately approved license scope.');
  check(Array.isArray(parsed.internal_only_materials), 'Internal-only materials metadata is required.');
  for (const item of parsed.internal_only_materials) check(exact(item, ['offer_id', 'filename', 'status', 'public_status', 'include_in_customer_download']) && id(item.offer_id) && filename(item.filename) && item.status === 'storyboard_only_no_recording' && item.public_status === 'hold' && item.include_in_customer_download === false && !parsed.product_assets.some(product => product.asset_files.some(file => file.filename === item.filename)), 'Internal storyboard cannot become a customer file or recorded course.');
  check(exact(parsed.validation, ['prior_unique_ids', 'new_ids', 'total_unique_ids', 'asset_mappings_existing', 'duplicate_ids', 'all_existing_and_new_registry_references_resolve', 'note']), 'Product source validation declaration is invalid.');
  return { offers, sourceVersion: parsed.version, sourceStatus: parsed.status, records: parsed.offers, productMetadata: { schemaVersion: 1, registryVersion: parsed.version, existingOfferAssetMappings: parsed.existing_offer_asset_mappings, products: parsed.product_assets, bundleRules: parsed.bundle_rules, internalOnlyMaterials: parsed.internal_only_materials, declaredValidation: parsed.validation } };
}

/** Validate asset references only after all six original registries are assembled. Never mutate offers. */
export function validatePrivateProductMetadata(metadata, offers, newOfferIds) {
  const byId = new Map(offers.map(offer => [offer.id, offer]));
  const products = new Map(metadata.products.map(product => [product.id, product]));
  for (const mapping of metadata.existingOfferAssetMappings) check(byId.has(mapping.offer_id) && !newOfferIds.includes(mapping.offer_id) && products.has(mapping.asset_product), 'Existing asset attachment does not resolve to a preserved earlier offer.');
  check(newOfferIds.every(key => products.has(key)) && metadata.products.every(product => newOfferIds.includes(product.id) || metadata.existingOfferAssetMappings.some(mapping => mapping.offer_id === product.id)), 'Product assets must reference exactly the new offers or approved existing attachment identities.');
  for (const product of metadata.products) {
    const offer = byId.get(product.id);
    check(offer && offer.ownerBrand === brands[product.brand] && offer.price.amountMinor === product.price * 100 && offer.price.currency === product.currency && byId.has(product.upsell), 'Product owner, original price or related service reference does not match the offer registry.');
  }
  for (const [parentId, rule] of Object.entries(metadata.bundleRules)) {
    const parent = products.get(parentId);
    check(parent, 'Asset bundle parent is not a registered private package.');
    for (const childId of rule.included_asset_offer_ids) {
      const child = products.get(childId);
      check(child && !metadata.bundleRules[childId], 'Asset bundle component is unresolved or recursively bundled.');
      check(child.asset_files.every(file => parent.asset_files.some(included => included.filename === file.filename && included.sha256 === file.sha256 && included.bytes === file.bytes)), 'Parent package does not contain the exact declared component assets.');
    }
  }
  for (const item of metadata.internalOnlyMaterials) check(byId.get(item.offer_id)?.status === 'hold', 'Internal course reference must remain an existing held offer.');
  const declared = metadata.declaredValidation;
  check(declared.prior_unique_ids === offers.length - newOfferIds.length && declared.new_ids === newOfferIds.length && declared.total_unique_ids === offers.length && declared.asset_mappings_existing === metadata.existingOfferAssetMappings.length && declared.duplicate_ids === 0 && declared.all_existing_and_new_registry_references_resolve === true, 'Declared source counts do not match independent registry validation.');
  return { products: products.size, existingAttachments: metadata.existingOfferAssetMappings.length, assetBundleParents: Object.keys(metadata.bundleRules).length, assetComponentReferences: Object.values(metadata.bundleRules).reduce((sum, rule) => sum + rule.included_asset_offer_ids.length, 0), internalOnlyMaterials: metadata.internalOnlyMaterials.length, publicAssets: 0, downloadApproved: false, previousOffersMutated: false };
}
