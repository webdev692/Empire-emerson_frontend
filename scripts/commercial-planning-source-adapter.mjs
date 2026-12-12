/** Offline-only planning import. It cannot write the commercial catalog or approve publication. */
const rootFields = ['version','status','catalog_policy','offers','prior_offer_counts','prior_total_offer_ids','new_offer_ids','total_offer_ids','public_status','live_checkout_enabled','channels','affiliate_candidates','publishing_pipeline','newsletter','membership','editorial_plan','sources','validation','scenario_assumptions'];
const channelFields = ['channel_id','channel','brand','status','existing_offer_ids','release_gate','validation_target','suggested_owner'];
const affiliateFields = ['candidate_id','program','brand','status','published_commission','eligibility_and_restrictions','proposed_content','source_ids','approved_account','affiliate_url','public_status','live_checkout_enabled'];
const publicationFields = ['planning_id','brand','working_title','audience','proposed_ebook_price_usd','proposed_print_price_usd','related_offer_id','manuscript_plan','status','isbn','listing_url','public_status','live_checkout_enabled'];
const editorialFields = ['week_start_et','brand','topic','related_offer_id','teaching_angle','repurpose','anchor','suggested_owner','status','published_url'];
export const planningCalendarFields = ['week_start_et','brand','topic','related_offer_id','teaching_angle','repurpose','anchor','suggested_owner','status'];
const scenarioFields = ['name','helena_orders','darin_orders','agency_orders','epdg_orders','empire_license_orders','sponsored_workshops','ebook_royalty_units','affiliate_cash_usd','product_receipts_usd','sponsor_receipts_usd','ebook_royalty_receipts_usd','total_receipts_usd','direct_payment_fees_usd','nonlabor_cost_usd','support_and_delivery_hours','valued_labor_usd','contribution_before_shared_overhead_marketing_tax_usd'];
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value, keys) => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 20000 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value);
const check = (value, message) => { if (!value) throw new Error(message); };
const unique = values => new Set(values).size === values.length;
const cents = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && Number.isSafeInteger(Math.round(value * 100)) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-7;
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value + 'T00:00:00Z').toISOString().slice(0,10) === value;
const sha = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const safeUrl = value => { try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash && !url.search; } catch { return false; } };

/** Strict RFC4180-style parsing with exact header/row shapes; no formula evaluation. */
export function parsePlanningCalendar(csv) {
  check(typeof csv === 'string' && csv.length <= 200000 && !csv.includes('\0'), 'Invalid planning CSV.');
  csv = csv.replace(/^\uFEFF/u, ''); // A UTF-8 BOM is encoding metadata; original bytes remain unchanged.
  const rows = []; let row = [], cell = '', quoted = false, closed = false;
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted) {
      if (char === '"') { if (csv[i+1] === '"') { cell += '"'; i++; } else { quoted = false; closed = true; } }
      else cell += char;
      continue;
    }
    if (char === '"') { check(cell === '' && !closed, 'Unexpected CSV quote.'); quoted = true; continue; }
    if (char === ',' || char === '\r' || char === '\n') {
      row.push(cell); cell = ''; closed = false;
      if (char !== ',') { if (char === '\r' && csv[i+1] === '\n') i++; rows.push(row); row = []; }
      continue;
    }
    check(!closed, 'Unexpected characters after CSV quote.'); cell += char;
  }
  check(!quoted, 'Unclosed CSV quote.');
  if (cell !== '' || closed || row.length) { row.push(cell); rows.push(row); }
  check(rows.length === 13 && rows[0].length === planningCalendarFields.length && rows[0].every((field,i) => field === planningCalendarFields[i]), 'Planning calendar requires exact headers and12 rows.');
  return rows.slice(1).map(values => {
    check(values.length === planningCalendarFields.length && values.every(value => text(value) && !/^[\s]*[=+@-]/u.test(value)), 'Invalid planning CSV row or formula-leading value.');
    return Object.fromEntries(planningCalendarFields.map((key,i) => [key,values[i]]));
  });
}

export function importPlanningSource(source, { commercialRegistry, priorRegistryReceipts, calendarRows, expectedVersion = '2026-12-12-batch-g-owner-review' }) {
  check(exact(source,rootFields) && source.version === expectedVersion, 'Unknown planning registry fields or version.');
  check(source.status === 'Planning and private integration only; no external application, publication, payments, or production deployment' && text(source.catalog_policy) && source.public_status === 'draft' && source.live_checkout_enabled === false, 'Planning-only approval boundary changed.');
  check(Array.isArray(source.offers) && source.offers.length === 0 && source.new_offer_ids === 0 && source.prior_total_offer_ids === 119 && source.total_offer_ids === 119, 'Planning metadata must add zero offers and preserve119.');
  check(record(commercialRegistry) && Array.isArray(commercialRegistry.offers) && commercialRegistry.offers.length === 119 && unique(commercialRegistry.offers.map(item => item.id)), 'A validated119-reference catalog is required.');
  const catalogIds = new Set(commercialRegistry.offers.map(item => item.id));
  check(Array.isArray(priorRegistryReceipts) && priorRegistryReceipts.length === 6 && unique(priorRegistryReceipts.map(item => item.fileName)), 'Six verified prior registry receipts are required.');
  check(record(source.prior_offer_counts) && Object.keys(source.prior_offer_counts).length === 6 && Object.values(source.prior_offer_counts).every(value => Number.isSafeInteger(value) && value > 0) && Object.values(source.prior_offer_counts).reduce((sum,n) => sum+n,0) === 119, 'Prior registry counts changed.');
  check(exact(source.validation,['prior_registry_files','referenced_ids','all_references_resolve','no_duplicate_existing_ids','no_new_commercial_ids']) && source.validation.all_references_resolve === true && source.validation.no_duplicate_existing_ids === true && source.validation.no_new_commercial_ids === true, 'Planning validation gates changed.');
  check(Array.isArray(source.validation.prior_registry_files) && source.validation.prior_registry_files.length === 6 && unique(source.validation.prior_registry_files.map(item => item.filename)), 'Invalid prior registry hash references.');
  for (const reference of source.validation.prior_registry_files) {
    check(exact(reference,['filename','sha256']) && text(reference.filename) && sha(reference.sha256), 'Invalid prior registry hash.');
    const receipt = priorRegistryReceipts.find(item => item.fileName === reference.filename);
    check(receipt && receipt.sha256 === reference.sha256 && receipt.offerCount === source.prior_offer_counts[reference.filename], 'Prior registry hash or count mismatch.');
  }
  check(Array.isArray(source.sources) && source.sources.length === 26 && unique(source.sources.map(item => item.source_id)), 'Expected26 distinct cited source references.');
  for (const item of source.sources) check(exact(item,['source_id','title','url','checked_date']) && /^S\d{2}$/.test(item.source_id) && text(item.title) && safeUrl(item.url) && date(item.checked_date), 'Invalid cited source metadata.');
  const sourceIds = new Set(source.sources.map(item => item.source_id)), allRelated = new Set(), planningIds = [];
  const related = (values) => { check(Array.isArray(values) && unique(values) && values.every(value => typeof value === 'string' && catalogIds.has(value)), 'Unresolved or duplicated commercial reference.'); values.forEach(value => allRelated.add(value)); };
  check(Array.isArray(source.channels) && source.channels.length === 9, 'Expected9 planning channels.');
  for (const item of source.channels) {
    check(exact(item,channelFields) && /^G-CH-\d{2}$/.test(item.channel_id) && ['channel','brand','status','release_gate','validation_target','suggested_owner'].every(key => text(item[key])), 'Invalid channel metadata.');
    related(item.existing_offer_ids); planningIds.push(item.channel_id);
  }
  check(Array.isArray(source.affiliate_candidates) && source.affiliate_candidates.length === 7, 'Expected7 affiliate candidates.');
  for (const item of source.affiliate_candidates) {
    check(exact(item,affiliateFields) && /^G-AFF-\d{2}$/.test(item.candidate_id) && ['program','brand','status','published_commission','eligibility_and_restrictions','proposed_content'].every(key => text(item[key])), 'Invalid affiliate planning metadata.');
    check(item.approved_account === false && item.affiliate_url === null && item.public_status === 'draft' && item.live_checkout_enabled === false, 'Affiliate candidates cannot imply account approval or publish a link.');
    check(Array.isArray(item.source_ids) && item.source_ids.length > 0 && unique(item.source_ids) && item.source_ids.every(value => sourceIds.has(value)), 'Unresolved affiliate source.');
    planningIds.push(item.candidate_id);
  }
  check(Array.isArray(source.publishing_pipeline) && source.publishing_pipeline.length === 5, 'Expected5 publication concepts.');
  for (const item of source.publishing_pipeline) {
    check(exact(item,publicationFields) && /^G-PUB-\d{2}$/.test(item.planning_id) && ['brand','working_title','audience','manuscript_plan'].every(key => text(item[key])) && cents(item.proposed_ebook_price_usd) && cents(item.proposed_print_price_usd), 'Invalid publication concept.');
    check(item.status === 'concept_only' && item.isbn === null && item.listing_url === null && item.public_status === 'draft' && item.live_checkout_enabled === false, 'Publication concept cannot imply a listing, ISBN or checkout.');
    related([item.related_offer_id]); planningIds.push(item.planning_id);
  }
  check(unique(planningIds) && planningIds.every(value => !catalogIds.has(value)), 'Planning IDs must be unique and separate from commercial IDs.');
  check(exact(source.newsletter,['proposed_name','status','frequency','no_purchase_or_signup_for_free_resource','no_import_from_recruiting_student_waiver_or_client_data']) && ['proposed_name','status','frequency'].every(key => text(source.newsletter[key])) && source.newsletter.no_purchase_or_signup_for_free_resource === true && source.newsletter.no_import_from_recruiting_student_waiver_or_client_data === true, 'Newsletter consent/free-resource separation changed.');
  check(exact(source.membership,['status','proposed_price_usd_per_month','new_offer_id','minimum_validation','live_checkout_enabled']) && source.membership.status === 'hold_concept_only' && source.membership.new_offer_id === null && source.membership.live_checkout_enabled === false && cents(source.membership.proposed_price_usd_per_month) && text(source.membership.minimum_validation), 'Membership must remain a held concept without a SKU.');
  check(Array.isArray(source.editorial_plan) && source.editorial_plan.length === 12 && Array.isArray(calendarRows) && calendarRows.length === 12, 'Expected12 matching unscheduled editorial entries.');
  for (const [index,item] of source.editorial_plan.entries()) {
    check(exact(item,editorialFields) && date(item.week_start_et) && ['brand','topic','teaching_angle','repurpose','anchor','suggested_owner'].every(key => text(item[key])) && item.status === 'draft_not_scheduled' && item.published_url === null, 'Editorial plan cannot imply scheduling or publication.');
    related([item.related_offer_id]);
    check(exact(calendarRows[index],planningCalendarFields) && planningCalendarFields.every(key => calendarRows[index][key] === item[key]), 'Calendar CSV differs from the registry.');
    if (index) check(Date.parse(item.week_start_et) - Date.parse(source.editorial_plan[index-1].week_start_et) === 7*86400000, 'Editorial dates must remain one weekly sequence.');
  }
  check(Array.isArray(source.validation.referenced_ids) && unique(source.validation.referenced_ids) && JSON.stringify([...allRelated].sort()) === JSON.stringify([...source.validation.referenced_ids].sort()), 'Declared references do not match the complete planning graph.');
  const scenarios = source.scenario_assumptions;
  check(exact(scenarios,['method','scenarios']) && text(scenarios.method) && Array.isArray(scenarios.scenarios) && scenarios.scenarios.length === 3 && unique(scenarios.scenarios.map(item => item.name)), 'Invalid private scenario assumptions.');
  for (const item of scenarios.scenarios) {
    check(exact(item,scenarioFields) && text(item.name) && scenarioFields.filter(key => key !== 'name').every(key => cents(item[key])), 'Invalid private scenario numbers.');
    check(['helena_orders','darin_orders','agency_orders','epdg_orders','empire_license_orders','sponsored_workshops','ebook_royalty_units'].every(key => Number.isSafeInteger(item[key])), 'Scenario quantities must be nonnegative integers.');
    const minor = key => Math.round(item[key]*100);
    check(minor('total_receipts_usd') === minor('product_receipts_usd')+minor('sponsor_receipts_usd')+minor('ebook_royalty_receipts_usd')+minor('affiliate_cash_usd'), 'Scenario receipt arithmetic mismatch.');
    check(minor('contribution_before_shared_overhead_marketing_tax_usd') === minor('total_receipts_usd')-minor('direct_payment_fees_usd')-minor('nonlabor_cost_usd')-minor('valued_labor_usd'), 'Scenario contribution arithmetic mismatch.');
  }
  const normalized = {
    schemaVersion: 1, planningVersion: source.version, privacy: 'Private owner-review planning; no publication, scheduling, provider application, payment or revenue recognition authorized.',
    commercialCatalog: { registryVersion: commercialRegistry.registryVersion, offerCount: 119, newOfferCount: 0, modified: false },
    gates: { publicationApproved: false, checkoutEnabled: false, externalApplicationsApproved: false, scheduled: false, livePaymentsEnabled: false },
    channels: structuredClone(source.channels), affiliateCandidates: structuredClone(source.affiliate_candidates), publishingPipeline: structuredClone(source.publishing_pipeline), newsletter: structuredClone(source.newsletter), membership: structuredClone(source.membership), editorialPlan: structuredClone(source.editorial_plan), citedSources: structuredClone(source.sources), illustrativeScenarios: structuredClone(source.scenario_assumptions),
  };
  const report = { result: 'PASS', schemaVersion: 1, planningVersion: source.version, commercialOfferCount: 119, newCommercialOffers: 0, planningIdentifiers: planningIds.length, channelPlans: 9, affiliateCandidates: 7, publicationConcepts: 5, editorialRows: 12, citedSources: 26, referencedCommercialIds: allRelated.size, priorRegistryHashesVerified: 6, membershipStatus: 'hold_concept_only', publicAffiliateUrls: 0, publicListings: 0, scheduledItems: 0, sourceBodiesPublished: 0, financialRecognition: 'none; illustrative arithmetic only', notes: ['Source claims and provider commission/platform policies were preserved as supplied private research, not independently re-verified or promoted to eligibility/account approval.', 'Calendar dates are proposed editorial metadata; no calendar event or publication was created.', 'All commercial and asset registries remain unchanged. Existing student, intern, waiver and client information is not imported.'] };
  return { normalized, report, publicProjection: { schemaVersion: 1, affiliates: [], publications: [], editorial: [], membership: null } };
}
