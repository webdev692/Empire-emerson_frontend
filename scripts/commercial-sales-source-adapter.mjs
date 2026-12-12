/** Offline private sales metadata validation. This module has no network, write or release capability. */
export const salesOfferFields = ['offer_id','brand','category','name','price_display','price_usd','billing','source_status','proposed_canonical_offer_id','payment_route','scope','exclusions','turnaround','release_gate','component_offer_ids','source_file','public_status','live_checkout_enabled','sales_use'];
export const salesCampaignFields = ['concept_id','brand','offer_id','theme','visual','proposed_cta','status','channel_assignment','published_url','approval_required','source_price','destination_reference'];
const rootFields = ['version','date','purpose','prior_offer_count','new_offer_ids','total_offer_count','sources','all_offers','featured_listings','product_listings','sponsor_ids','institutional_ids','guardrails','release_status'];
const featuredFields = ['offer_id','brand','name','source_price_usd','price_display','billing','source_status','copy','audience','destination_reference','destination_note','cta','public_status','live_checkout_enabled','requires_release_approval'];
const productFields = ['id','title','price_usd','source_status','asset_status','format','version','asset_sha256','public_status','live_checkout_enabled'];
const ownerLabels = { HELENA: 'Helena', DARIN: 'Darin', TEE: 'Empire', TEA: 'Agency', EPDG: 'EPDG' };
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value, keys) => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 20000 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value);
const sha = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const unique = values => new Set(values).size === values.length;
const check = (value,message) => { if (!value) throw new Error(message); };
const privateOnly = item => item.public_status === 'draft' && item.live_checkout_enabled === false;
const sameIds = (a,b) => unique(a) && unique(b) && equal([...a].sort(),[...b].sort());
const id = value => typeof value === 'string' && /^[A-Z][A-Z0-9]*-[A-Z0-9]+-\d{2,3}$/.test(value);
const safeMember = value => text(value) && !value.includes('\\') && !value.includes(':') && !value.startsWith('/') && !value.split('/').some(part => !part || part === '.' || part === '..');

/** Strict bounded RFC4180-style reader; returns strings, never evaluates formulas. */
export function parseSalesCsv(csv, fields, expectedRows) {
  check(typeof csv === 'string' && csv.length <= 1000000 && !csv.includes('\0') && Array.isArray(fields) && unique(fields) && fields.every(text) && Number.isSafeInteger(expectedRows) && expectedRows > 0 && expectedRows <= 119, 'Invalid sales CSV input.');
  csv = csv.replace(/^\uFEFF/u,'');
  const rows = []; let row = [], cell = '', quoted = false, closed = false;
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted) {
      if (char === '"') { if (csv[i+1] === '"') { cell += '"'; i++; } else { quoted = false; closed = true; } }
      else cell += char;
      continue;
    }
    if (char === '"') { check(cell === '' && !closed,'Unexpected CSV quote.'); quoted = true; continue; }
    if (char === ',' || char === '\r' || char === '\n') {
      row.push(cell); cell = ''; closed = false;
      if (char !== ',') { if (char === '\r' && csv[i+1] === '\n') i++; rows.push(row); row = []; }
      continue;
    }
    check(!closed,'Unexpected characters after CSV quote.'); cell += char;
  }
  check(!quoted,'Unclosed CSV quote.');
  if (cell !== '' || closed || row.length) { row.push(cell); rows.push(row); }
  check(rows.length === expectedRows+1 && equal(rows[0],fields),'Sales CSV header or row count changed.');
  return rows.slice(1).map(values => {
    check(values.length === fields.length && values.every(value => value.length <= 20000 && !/^[\s]*[=+@-]/u.test(value) && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)), 'Invalid sales CSV cell or formula-leading value.');
    return Object.fromEntries(fields.map((field,i) => [field,values[i]]));
  });
}

export function parseSalesStageDefinitions(markdown) {
  check(typeof markdown === 'string' && markdown.length <= 100000,'Invalid sales handbook.');
  check([...markdown.matchAll(/^\| Stage \| Minimum evidence \| Next action \|\r?$/gm)].length === 1,'Expected one proposed stage/evidence table.');
  const tables = [...markdown.matchAll(/^\| Stage \| Minimum evidence \| Next action \|\r?\n\|[-|]+\|\r?\n((?:\|[^\r\n]+\|\r?\n?)+)/gm)];
  check(tables.length === 1,'Expected one proposed stage/evidence table.');
  const rows = tables[0][1].trim().split(/\r?\n/).map(line => line.slice(1,-1).split('|').map(cell => cell.trim()));
  check(rows.length === 11 && rows.every(row => row.length === 3 && row.every(text)) && unique(rows.map(row => row[0])),'Expected11 distinct proposed stage definitions.');
  return rows.map(([stage,minimumEvidence,nextAction]) => ({ stage,minimumEvidence,nextAction,crmStage: null,mappingApproved: false,advanceEnabled: false }));
}

function priceDisplay(price,billing) {
  if (price === null) { check(['quote','variable'].includes(billing),'Missing price must remain quote or variable.'); return billing === 'quote' ? 'Custom quote' : 'Variable / no checkout'; }
  check(typeof price === 'number' && Number.isFinite(price) && price >= 0 && Number.isSafeInteger(Math.round(price*100)) && Math.abs(price*100-Math.round(price*100)) < 1e-7,'Invalid source price.');
  check(['fixed','from','monthly','annual','session','per_participant'].includes(billing),'Unknown source billing.');
  if (price === 0) return 'Free';
  const amount = '$'+price.toLocaleString('en-US',{ maximumFractionDigits: 2 });
  return billing === 'from' ? 'From '+amount : amount+({monthly:'/mo',annual:'/yr',session:'/session',per_participant:'/person'}[billing] ?? '');
}

/** Context receipts must be calculated from immutable original bytes by the offline caller. */
export function importSalesSource(source, { commercialRegistry, sourceFiles, referencedSourceReceipts, paymentProposal, productAssets, archiveInventory, campaignRows, masterRows, stageDefinitions, homepageReferences }) {
  check(exact(source,rootFields) && source.version === '0.9.0' && /^\d{4}-\d{2}-\d{2}$/.test(source.date) && source.purpose === 'Sales collateral metadata only; no new offers, no mutations' && source.release_status === 'owner_review_only','Unknown sales source schema or approval boundary.');
  check(source.prior_offer_count === 119 && source.total_offer_count === 119 && Array.isArray(source.new_offer_ids) && source.new_offer_ids.length === 0,'Sales metadata must preserve119 and add zero offers.');
  check(Array.isArray(source.guardrails) && source.guardrails.length === 6 && source.guardrails.every(text),'Missing sales source guardrails.');
  check(record(commercialRegistry) && text(commercialRegistry.registryVersion) && Array.isArray(commercialRegistry.offers) && commercialRegistry.offers.length === 119 && unique(commercialRegistry.offers.map(item=>item.id)),'A validated119-reference catalog is required.');
  check(Array.isArray(sourceFiles) && sourceFiles.length === 6 && unique(sourceFiles.map(item=>item.fileName)) && sourceFiles.every(item=>text(item.fileName) && sha(item.sha256) && record(item.content) && Array.isArray(item.content.offers)),'Six original offer registry files are required.');
  check(Array.isArray(referencedSourceReceipts) && referencedSourceReceipts.length === 8 && unique(referencedSourceReceipts.map(item=>item.fileName)) && referencedSourceReceipts.every(item=>text(item.fileName) && sha(item.sha256)),'Eight independently calculated source hash receipts are required.');
  check(record(source.sources) && sameIds(Object.keys(source.sources),referencedSourceReceipts.map(item=>item.fileName)) && referencedSourceReceipts.every(item=>source.sources[item.fileName] === item.sha256),'Referenced source hash mismatch.');
  check(sourceFiles.every(item=>source.sources[item.fileName] === item.sha256),'Original registry receipt mismatch.');
  const originals = new Map();
  for (const file of sourceFiles) for (const item of file.content.offers) {
    check(record(item) && id(item.id) && !originals.has(item.id) && privateOnly(item),'Duplicate or approved original source record.');
    originals.set(item.id,{ item,file });
  }
  const catalog = new Map(commercialRegistry.offers.map(item=>[item.id,item]));
  check(sameIds([...originals.keys()],[...catalog.keys()]),'Original IDs do not match the validated catalog.');
  check(record(paymentProposal) && paymentProposal.activationEnabled === false && Array.isArray(paymentProposal.mappings) && sameIds(paymentProposal.mappings.map(item=>item.offerId),[...catalog.keys()]),'A complete inactive payment proposal is required.');
  const payments = new Map(paymentProposal.mappings.map(item=>[item.offerId,item]));
  check(Array.isArray(source.all_offers) && sameIds(source.all_offers.map(item=>item.offer_id),[...catalog.keys()]),'Sales source must reference every existing ID exactly once.');
  const offers = new Map(source.all_offers.map(item=>[item.offer_id,item]));
  const diagnostics = [], normalizedOffers = [];
  for (const row of source.all_offers) {
    check(exact(row,salesOfferFields) && privateOnly(row) && text(row.sales_use),'Invalid sales offer or publication boundary.');
    const { item: original,file } = originals.get(row.offer_id), current = catalog.get(row.offer_id), proposed = payments.get(row.offer_id);
    const pairs = [['category','category'],['name','name'],['price_usd','price_usd'],['billing','billing'],['source_status','status'],['scope','scope'],['exclusions','exclusions'],['turnaround','turnaround']];
    check(pairs.every(([a,b])=>equal(row[a],original[b])) && row.release_gate === (original.release_gate ?? null) && row.source_file === file.fileName,'Original offer content, price, status or source changed.');
    check(row.price_display === priceDisplay(original.price_usd,original.billing),'Displayed price differs from the original price or billing.');
    check(Array.isArray(row.component_offer_ids) && unique(row.component_offer_ids) && equal(row.component_offer_ids,original.component_offer_ids ?? []) && row.component_offer_ids.every(value=>catalog.has(value) && value !== row.offer_id),'Original component relationship changed.');
    check(current.source?.fileName === file.fileName && current.source.sha256 === file.sha256 && current.source.recordId === row.offer_id && current.title === original.name && equal(current.scope,[original.scope]) && equal(current.exclusions,[original.exclusions]) && current.turnaround === original.turnaround && current.price?.amountMinor === (original.price_usd === null ? null : Math.round(original.price_usd*100)) && current.price.currency === 'USD','Validated catalog no longer matches original source content or hash.');
    check(row.brand === ownerLabels[current.ownerBrand] && ['draft','hold'].includes(current.status) && current.publication?.previewApproved === false && current.publication.publicApproved === false && current.publication.checkoutApproved === false && current.contractingEntityKey === null,'Current catalog approval, brand or contracting boundary changed.');
    check((current.canonicalOfferId ?? row.offer_id) === (original.canonical_offer_id ?? row.offer_id) && equal(current.bundleComponents.map(item=>item.offerId),row.component_offer_ids),'Canonical or bundle identity changed.');
    check(proposed.originalSourceStatus === original.status && proposed.currentStatus === current.status && proposed.sourcePrice === original.price_usd && proposed.currentCanonicalOfferId === (current.canonicalOfferId ?? row.offer_id) && equal(proposed.componentOfferIds,row.component_offer_ids),'Payment proposal no longer matches the original/current catalog.');
    check(proposed.publicationApproved === false && proposed.checkoutEnabled === false && proposed.legalSellerVerified === false && proposed.providerConfigured === false && proposed.approvalRequired === true,'Payment proposal activation is forbidden.');
    check(row.proposed_canonical_offer_id === proposed.proposedCanonicalOfferId && catalog.has(row.proposed_canonical_offer_id) && row.payment_route === proposed.proposedRoute && text(proposed.effectiveRoute),'Sales alias or route differs from the reviewed payment proposal.');
    if (original.status === 'hold' || current.status === 'hold') check(current.status === 'hold' && proposed.effectiveRoute === 'Hold — no checkout' && row.sales_use === 'Do not market / sell','Held source cannot become marketable.');
    if (original.existing_public_catalog === true) check(row.payment_route === 'Existing Eventbrite only' && row.sales_use === 'Existing Eventbrite route only','Existing registration references cannot create duplicate checkout.');
    if (row.payment_route !== proposed.effectiveRoute) diagnostics.push({offerId:row.offer_id,type:'proposed_route_overridden_by_hold',proposedRoute:row.payment_route,effectiveRoute:proposed.effectiveRoute,requiresOwnerReview:true});
    normalizedOffers.push({...structuredClone(row),currentCanonicalOfferId:proposed.currentCanonicalOfferId,effectivePaymentRoute:proposed.effectiveRoute,currentStatus:current.status,publicationApproved:false,checkoutEnabled:false,canonicalMutationApproved:false});
  }
  check(Array.isArray(masterRows) && masterRows.length === 119 && sameIds(masterRows.map(item=>item.offer_id),[...catalog.keys()]),'Master CSV requires119 matching references.');
  for (const row of masterRows) {
    const offer = offers.get(row.offer_id);
    check(exact(row,salesOfferFields) && salesOfferFields.every(key=>row[key] === (key === 'component_offer_ids' ? offer[key].join(';') : typeof offer[key] === 'boolean' ? (offer[key] ? 'True' : 'False') : offer[key] === null ? '' : String(offer[key]))),'Master CSV differs from sales source.');
  }
  check(Array.isArray(homepageReferences) && homepageReferences.length > 0 && unique(homepageReferences) && homepageReferences.every(value=>{try {const url=new URL(value); return url.protocol==='https:' && !url.username && !url.password && !url.port && !url.search && !url.hash && url.pathname==='/' && value===url.href;} catch {return false;}}),'Verified homepage references are required.');
  const homepage = value => typeof value === 'string' && homepageReferences.includes(value);
  check(Array.isArray(source.featured_listings) && source.featured_listings.length === 26 && unique(source.featured_listings.map(item=>item.offer_id)),'Expected26 unique featured draft references.');
  for (const item of source.featured_listings) {
    const original = offers.get(item.offer_id);
    check(exact(item,featuredFields) && original && privateOnly(item) && item.requires_release_approval === true && ['copy','audience','destination_note','cta'].every(key=>text(item[key])) && homepage(item.destination_reference),'Invalid featured draft or unverified destination reference.');
    check(['brand','name','billing','source_status','price_display'].every(key=>item[key] === original[key]) && item.source_price_usd === original.price_usd,'Featured source identity, price or status changed.');
  }
  check(Array.isArray(productAssets) && productAssets.length === 6 && unique(productAssets.map(item=>item.id)) && Array.isArray(source.product_listings) && sameIds(source.product_listings.map(item=>item.id),productAssets.map(item=>item.id)),'Expected six unchanged product references.');
  for (const item of source.product_listings) {
    const asset = productAssets.find(asset=>asset.id === item.id), original = offers.get(item.id);
    check(exact(item,productFields) && original && privateOnly(item) && privateOnly(asset) && item.asset_status === 'owner_review_draft' && item.asset_status === asset.asset_status && item.title === asset.title && item.price_usd === original.price_usd && item.price_usd === asset.price && item.source_status === original.source_status && item.version === asset.version && item.format === asset.format && sha(item.asset_sha256) && item.asset_sha256 === asset.package_sha256,'Product version, asset hash, price, status or release boundary changed.');
  }
  for (const [key,count] of [['sponsor_ids',4],['institutional_ids',6]]) check(Array.isArray(source[key]) && source[key].length === count && unique(source[key]) && source[key].every(value=>catalog.has(value)),'Unresolved or duplicate specialist references.');
  check(source.sponsor_ids.every(value=>catalog.get(value).serviceId === 'sponsorship' && catalog.get(value).ownerBrand === 'TEE') && source.institutional_ids.every(value=>catalog.get(value).serviceId === 'institutional-training' && catalog.get(value).ownerBrand === 'EPDG' && !catalog.get(value).existingPublicCatalog),'Specialist references have the wrong source ownership or service.');
  check(Array.isArray(campaignRows) && campaignRows.length === 15 && unique(campaignRows.map(item=>item.concept_id)),'Expected15 unique campaign concepts.');
  for (const item of campaignRows) {
    const original = offers.get(item.offer_id);
    check(exact(item,salesCampaignFields) && /^I-COPY-\d{2}$/.test(item.concept_id) && !catalog.has(item.concept_id) && original && item.brand === original.brand && item.source_price === original.price_display && ['theme','visual','proposed_cta','channel_assignment','approval_required'].every(key=>text(item[key])) && item.status === 'Draft; not scheduled' && item.published_url === '' && homepage(item.destination_reference),'Invalid campaign concept, source reference, approval or destination.');
  }
  check(Array.isArray(archiveInventory) && archiveInventory.length === 19 && unique(archiveInventory.map(item=>item.path)),'Expected19 distinct archive members.');
  for (const item of archiveInventory) check(record(item) && safeMember(item.path) && item.filename === item.path && item.safePath === true && Number.isSafeInteger(item.bytes) && item.bytes > 0 && sha(item.sha256) && item.version === source.version && item.exactVersionApproved === false && item.destinationApproved === false,'Invalid collateral identity, path or approval.');
  check(archiveInventory.filter(item=>/^(01_review_collateral|02_presentations|03_sales_operations)\//.test(item.path)).length === 15,'Expected15 collateral and operations documents among19 members.');
  check(Array.isArray(stageDefinitions) && stageDefinitions.length === 11 && unique(stageDefinitions.map(item=>item.stage)) && stageDefinitions.every(item=>exact(item,['stage','minimumEvidence','nextAction','crmStage','mappingApproved','advanceEnabled']) && ['stage','minimumEvidence','nextAction'].every(key=>text(item[key])) && item.crmStage === null && item.mappingApproved === false && item.advanceEnabled === false),'Stage definitions cannot authorize CRM mappings or advancement.');
  const gates = {publicationApproved:false,exactVersionApproved:false,destinationApproved:false,checkoutEnabled:false,schedulingApproved:false,crmAdvancementEnabled:false};
  const normalized = {schemaVersion:1,version:source.version,sourceDate:source.date,status:'private_owner_review_metadata_only',commercialRegistryVersion:commercialRegistry.registryVersion,commercialOfferCount:119,newCommercialOffers:0,gates,sourceReceipts:structuredClone(referencedSourceReceipts),offers:normalizedOffers,featuredListings:source.featured_listings.map(item=>({...structuredClone(item),...gates})),productListings:source.product_listings.map(item=>({...structuredClone(item),...gates})),sponsorIds:[...source.sponsor_ids],institutionalIds:[...source.institutional_ids],campaignConcepts:campaignRows.map(item=>({...structuredClone(item),...gates})),collateralInventory:structuredClone(archiveInventory),stageDefinitions:structuredClone(stageDefinitions),diagnostics};
  const report = {result:'PASS',schemaVersion:1,version:source.version,commercialOfferCount:119,newCommercialOffers:0,modifiedCommercialOffers:0,originalRegistryHashesVerified:6,referencedSourceHashesVerified:8,featuredDrafts:26,productDrafts:6,sponsorReferences:4,institutionalReferences:6,archiveMembers:19,collateralDocuments:15,campaignConcepts:15,stageDefinitions:11,approvedStageMappings:0,heldOffers:normalizedOffers.filter(item=>item.currentStatus==='hold').length,proposedRoutesOverriddenByHold:diagnostics.length,publicListings:0,publishedAssets:0,scheduledConcepts:0,liveCheckouts:0,sourceBodiesPublished:0};
  return {normalized,report,publicProjection:{schemaVersion:1,offers:[],collateral:[],campaigns:[],stageMappings:[]}};
}
