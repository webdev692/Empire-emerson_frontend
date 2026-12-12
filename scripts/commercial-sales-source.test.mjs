import test from 'node:test';
import assert from 'node:assert/strict';
import { importSalesSource, parseSalesCsv, parseSalesStageDefinitions, salesCampaignFields, salesOfferFields } from './commercial-sales-source-adapter.mjs';

// Synthetic content only. No private source names, source hashes, collateral or offer copy are fixtures.
function fixture() {
  const sourceFiles = Array.from({length:6},(_,i)=>({fileName:`Synthetic_${i}_Registry.json`,sha256:String(i+1).repeat(64),content:{offers:[]}}));
  const catalog = [], all = [], mappings = [];
  for (let i=0;i<119;i++) {
    const offerId = `Z-SYN-${String(i+1).padStart(3,'0')}`, held = i===4, existing = i===15;
    const ownerBrand = i<4?'TEE':i>=6&&i<12?'EPDG':'HELENA';
    const brand = {TEE:'Empire',EPDG:'EPDG',HELENA:'Helena'}[ownerBrand];
    const original = {id:offerId,category:'Synthetic category',name:`Synthetic offer ${i}`,price_usd:held?null:49,billing:held?'quote':'fixed',scope:'A fictional, bounded scope.',exclusions:'Fictional exclusions.',turnaround:'After synthetic review',status:held?'hold':'launch',public_status:'draft',live_checkout_enabled:false,component_offer_ids:i===13?['Z-SYN-001','Z-SYN-002']:[],existing_public_catalog:existing};
    const file = sourceFiles[Math.floor(i/20)]; file.content.offers.push(original);
    const route = existing?'Existing Eventbrite only':held?'Quote only — no preset price':i===12?'Alias only — no independent price':'Proposed fixed price; release gate';
    const proposedId = i===12?'Z-SYN-014':offerId;
    catalog.push({id:offerId,ownerBrand,serviceId:i<4?'sponsorship':i>=6&&i<12?'institutional-training':'general',title:original.name,scope:[original.scope],exclusions:[original.exclusions],turnaround:original.turnaround,price:{currency:'USD',amountMinor:held?null:4900},status:held?'hold':'draft',publication:{previewApproved:false,publicApproved:false,checkoutApproved:false},contractingEntityKey:null,bundleComponents:original.component_offer_ids.map(offerId=>({offerId})),canonicalOfferId:null,existingPublicCatalog:existing,source:{fileName:file.fileName,sha256:file.sha256,recordId:offerId}});
    all.push({offer_id:offerId,brand,category:original.category,name:original.name,price_display:held?'Custom quote':'$49',price_usd:original.price_usd,billing:original.billing,source_status:original.status,proposed_canonical_offer_id:proposedId,payment_route:route,scope:original.scope,exclusions:original.exclusions,turnaround:original.turnaround,release_gate:null,component_offer_ids:[...original.component_offer_ids],source_file:file.fileName,public_status:'draft',live_checkout_enabled:false,sales_use:existing?'Existing Eventbrite route only':held?'Do not market / sell':'Proposed; quote only after approval'});
    mappings.push({offerId,originalSourceStatus:original.status,currentStatus:held?'hold':'draft',sourcePrice:original.price_usd,currentCanonicalOfferId:offerId,proposedCanonicalOfferId:proposedId,proposedRoute:route,effectiveRoute:held?'Hold — no checkout':route,componentOfferIds:[...original.component_offer_ids],publicationApproved:false,checkoutEnabled:false,legalSellerVerified:false,providerConfigured:false,approvalRequired:true});
  }
  const referencedSourceReceipts = [...sourceFiles.map(({fileName,sha256})=>({fileName,sha256})),{fileName:'Synthetic_Payment_Proposal.json',sha256:'a'.repeat(64)},{fileName:'Synthetic_Planning.json',sha256:'b'.repeat(64)}];
  const productAssets = all.slice(0,6).map((item,i)=>({id:item.offer_id,title:item.name,price:item.price_usd,asset_status:'owner_review_draft',public_status:'draft',live_checkout_enabled:false,format:'Synthetic document',version:'0.9.0',package_sha256:String(i+1).repeat(64)}));
  const homepageReferences = ['https://example.invalid/'];
  const source = {version:'0.9.0',date:'2026-12-12',purpose:'Sales collateral metadata only; no new offers, no mutations',prior_offer_count:119,new_offer_ids:[],total_offer_count:119,sources:Object.fromEntries(referencedSourceReceipts.map(item=>[item.fileName,item.sha256])),all_offers:all,featured_listings:all.slice(0,26).map(item=>({offer_id:item.offer_id,brand:item.brand,name:item.name,source_price_usd:item.price_usd,price_display:item.price_display,billing:item.billing,source_status:item.source_status,copy:'Synthetic draft copy.',audience:'Synthetic audience.',destination_reference:homepageReferences[0],destination_note:'Homepage reference only; exact destination unapproved.',cta:'Synthetic inquiry.',public_status:'draft',live_checkout_enabled:false,requires_release_approval:true})),product_listings:productAssets.map(asset=>({id:asset.id,title:asset.title,price_usd:asset.price,source_status:all.find(item=>item.offer_id===asset.id).source_status,asset_status:asset.asset_status,format:asset.format,version:asset.version,asset_sha256:asset.package_sha256,public_status:'draft',live_checkout_enabled:false})),sponsor_ids:all.slice(0,4).map(item=>item.offer_id),institutional_ids:all.slice(6,12).map(item=>item.offer_id),guardrails:Array.from({length:6},(_,i)=>`Synthetic guardrail ${i}`),release_status:'owner_review_only'};
  const campaignRows = all.slice(0,15).map((item,i)=>({concept_id:`I-COPY-${String(81+i).padStart(2,'0')}`,brand:item.brand,offer_id:item.offer_id,theme:'Synthetic theme',visual:'Synthetic visual',proposed_cta:'Synthetic CTA',status:'Draft; not scheduled',channel_assignment:'Unassigned synthetic account',published_url:'',approval_required:'Exact version and destination approval required',source_price:item.price_display,destination_reference:homepageReferences[0]}));
  const archiveInventory = Array.from({length:19},(_,i)=>({path:`${i<15?'01_review_collateral':'04_registry'}/synthetic-${i}.txt`,filename:`${i<15?'01_review_collateral':'04_registry'}/synthetic-${i}.txt`,safePath:true,bytes:100+i,sha256:'c'.repeat(64),version:'0.9.0',exactVersionApproved:false,destinationApproved:false}));
  const stageDefinitions = Array.from({length:11},(_,i)=>({stage:`Synthetic stage ${i}`,minimumEvidence:'Synthetic evidence',nextAction:'Synthetic action',crmStage:null,mappingApproved:false,advanceEnabled:false}));
  const context = {commercialRegistry:{registryVersion:'synthetic-v1',offers:catalog},sourceFiles,referencedSourceReceipts,paymentProposal:{activationEnabled:false,mappings},productAssets,archiveInventory,campaignRows,masterRows:[],stageDefinitions,homepageReferences};
  refreshMaster(source,context);
  return {source,context};
}
function refreshMaster(source,context) {
  context.masterRows = source.all_offers.map(item=>Object.fromEntries(salesOfferFields.map(key=>[key,key==='component_offer_ids'?item[key].join(';'):typeof item[key]==='boolean'?(item[key]?'True':'False'):item[key]===null?'':String(item[key])])));
}
const execute = value => importSalesSource(value.source,value.context);
const reject = (change,pattern) => { const value=fixture(); change(value.source,value.context); assert.throws(()=>execute(value),pattern); };
const csv = (fields,rows) => fields.join(',')+'\r\n'+rows.map(row=>fields.map(key=>'"'+row[key].replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
const freeze = value => { if(value && typeof value==='object'){Object.freeze(value);Object.values(value).forEach(freeze);}return value; };

test('imports119 unchanged synthetic references into private metadata with zero release permissions',()=>{
  const result=execute(fixture());
  assert.equal(result.report.commercialOfferCount,119);assert.equal(result.report.newCommercialOffers,0);assert.equal(result.report.modifiedCommercialOffers,0);
  assert.equal(result.report.campaignConcepts,15);assert.equal(result.report.archiveMembers,19);assert.equal(result.report.collateralDocuments,15);assert.equal(result.report.stageDefinitions,11);
  assert.deepEqual(result.publicProjection,{schemaVersion:1,offers:[],collateral:[],campaigns:[],stageMappings:[]});
  for(const item of result.normalized.featuredListings) {assert.equal(item.exactVersionApproved,false);assert.equal(item.destinationApproved,false);assert.equal(item.publicationApproved,false);}
  assert.equal(result.normalized.offers[0].price_usd,49);
});
test('keeps proposed aliases separate from current canonical identity and effective holds',()=>{
  const result=execute(fixture());const alias=result.normalized.offers[12];
  assert.notEqual(alias.currentCanonicalOfferId,alias.proposed_canonical_offer_id);assert.equal(alias.canonicalMutationApproved,false);
  const held=result.normalized.offers[4];assert.equal(held.currentStatus,'hold');assert.equal(held.effectivePaymentRoute,'Hold — no checkout');assert.equal(held.checkoutEnabled,false);assert.equal(result.report.proposedRoutesOverriddenByHold,1);
});
test('rejects changed source price, display price, scope, original status and bundle composition',()=>{
  for(const change of [s=>{s.all_offers[0].price_usd=59;},s=>{s.all_offers[0].price_display='$59';},s=>{s.all_offers[0].scope='Altered scope';},s=>{s.all_offers[0].source_status='pilot';},s=>{s.all_offers[13].component_offer_ids.reverse();}]) reject(change,/Original|Displayed/);
});
test('rejects unknown or duplicated offer IDs, changed source hashes and extra schema fields',()=>{
  reject(s=>{s.all_offers[0].offer_id='Z-NEW-999';},/every existing ID/);
  reject(s=>{s.all_offers[1].offer_id=s.all_offers[0].offer_id;},/every existing ID/);
  reject(s=>{s.sources.Synthetic_0_Registry='d'.repeat(64);},/source hash/);
  reject(s=>{s.sources['Synthetic_0_Registry.json']='d'.repeat(64);},/source hash/);
  reject(s=>{s.new_offer_ids.push('Z-NEW-999');},/zero offers/);
  reject(s=>{s.approved=true;},/schema/);
});
test('rejects alias mutation and mismatched or activated payment proposals',()=>{
  reject(s=>{s.all_offers[12].proposed_canonical_offer_id='Z-SYN-015';},/alias or route/);
  reject((s,c)=>{c.commercialRegistry.offers[12].canonicalOfferId='Z-SYN-014';},/Canonical/);
  reject((s,c)=>{c.paymentProposal.mappings[0].sourcePrice=59;},/Payment proposal/);
  reject((s,c)=>{c.paymentProposal.mappings[0].legalSellerVerified=true;},/activation/);
  reject((s,c)=>{c.paymentProposal.activationEnabled=true;},/inactive payment/);
});
test('fails closed for hold removal, marketable held copy or duplicate registration checkout',()=>{
  reject((s,c)=>{c.paymentProposal.mappings[4].effectiveRoute='Quote only';},/Held source/);
  reject(s=>{s.all_offers[4].sales_use='Quote now';},/Held source/);
  reject((s,c)=>{s.all_offers[15].payment_route='New checkout';c.paymentProposal.mappings[15].proposedRoute='New checkout';},/duplicate checkout/);
  reject((s,c)=>{c.commercialRegistry.offers[0].publication.publicApproved=true;},/approval/);
});
test('rejects false featured approval, malicious destinations and collateral price drift',()=>{
  reject(s=>{s.featured_listings[0].requires_release_approval=false;},/featured draft/);
  reject(s=>{s.featured_listings[0].source_price_usd=59;},/Featured source/);
  reject(s=>{s.featured_listings[0].public_status='published';},/featured draft/);
  for(const url of ['https://example.invalid/#token=private','https://example.invalid/?utm_source=hidden','https://user@example.invalid/','javascript:alert(1)','https://unverified.invalid/']) reject(s=>{s.featured_listings[0].destination_reference=url;},/destination/);
});
test('rejects product package/version/hash swaps and public release',()=>{
  reject(s=>{s.product_listings[0].asset_sha256='e'.repeat(64);},/Product version/);
  reject(s=>{s.product_listings[0].version='1.0.0';},/Product version/);
  reject(s=>{s.product_listings[0].live_checkout_enabled=true;},/Product version/);
  reject((s,c)=>{c.productAssets[0].public_status='published';},/Product version/);
});
test('rejects scheduled, published or wrongly attributed campaign concepts',()=>{
  reject((s,c)=>{c.campaignRows[0].status='Scheduled';},/campaign concept/);
  reject((s,c)=>{c.campaignRows[0].published_url='https://example.invalid/post';},/campaign concept/);
  reject((s,c)=>{c.campaignRows[0].source_price='$59';},/campaign concept/);
  reject((s,c)=>{c.campaignRows[0].offer_id='G-PLAN-001';},/campaign concept/);
  reject((s,c)=>{c.campaignRows[0].destinationApproved=true;},/campaign concept/);
});
test('rejects collateral path traversal, duplicate identity, missing bytes and inferred approvals',()=>{
  for(const path of ['../private.pdf','/private.pdf','C:/private.pdf','dir\\private.pdf','dir//private.pdf']) reject((s,c)=>{c.archiveInventory[0].path=path;c.archiveInventory[0].filename=path;},/collateral/);
  reject((s,c)=>{c.archiveInventory[0].exactVersionApproved=true;},/collateral/);
  reject((s,c)=>{c.archiveInventory[0].destinationApproved=true;},/collateral/);
  reject((s,c)=>{c.archiveInventory[0].bytes=0;},/collateral/);
  reject((s,c)=>{c.archiveInventory[1]=structuredClone(c.archiveInventory[0]);},/distinct archive/);
});
test('rejects CRM stage advancement and sponsor/institutional references from the wrong owner',()=>{
  reject((s,c)=>{c.stageDefinitions[0].crmStage='S1';},/Stage definitions/);
  reject((s,c)=>{c.stageDefinitions[0].advanceEnabled=true;},/Stage definitions/);
  reject(s=>{s.sponsor_ids[0]='Z-SYN-014';},/Specialist/);
  reject(s=>{s.institutional_ids[0]='Z-SYN-016';},/Specialist/);
});
test('strict CSV readers preserve quoted multiline text and reject mismatches, formulas and malformed quoting',()=>{
  const value=fixture();value.context.campaignRows[0].theme='A comma, a "quote"\nand a line';
  assert.deepEqual(parseSalesCsv('\uFEFF'+csv(salesCampaignFields,value.context.campaignRows),salesCampaignFields,15),value.context.campaignRows);
  assert.deepEqual(parseSalesCsv(csv(salesOfferFields,value.context.masterRows),salesOfferFields,119),value.context.masterRows);
  reject((s,c)=>{c.masterRows[0].price_usd='59';},/Master CSV/);
  for(const bad of ['=SUM(A1:A2)',' +command','@external','-formula']) { const v=fixture();v.context.campaignRows[0].theme=bad;assert.throws(()=>parseSalesCsv(csv(salesCampaignFields,v.context.campaignRows),salesCampaignFields,15),/formula/); }
  assert.throws(()=>parseSalesCsv('a\n"unterminated',['a'],1),/Unclosed/);
  assert.throws(()=>parseSalesCsv('a\n"closed"extra',['a'],1),/after CSV quote/);
  assert.throws(()=>parseSalesCsv('a,b\nwrong,count',['a'],1),/header/);
});
test('handbook parser preserves eleven evidence definitions without guessing S1–S9 mapping',()=>{
  const rows=fixture().context.stageDefinitions;
  const table='| Stage | Minimum evidence | Next action |\n|---|---|---|\n'+rows.map(x=>`| ${x.stage} | ${x.minimumEvidence} | ${x.nextAction} |`).join('\n')+'\n';
  assert.deepEqual(parseSalesStageDefinitions('Draft only\n'+table),rows);
  assert.throws(()=>parseSalesStageDefinitions(table+table),/one proposed/);
  assert.throws(()=>parseSalesStageDefinitions(table.replace('| Synthetic stage 10 | Synthetic evidence | Synthetic action |\n','')),/11 distinct/);
});
test('import is non-mutating, accepts frozen inputs, and returns detached private copies',()=>{
  const value=freeze(fixture()),before=JSON.stringify(value);const result=execute(value);
  result.normalized.offers[0].scope='Changed returned object';result.normalized.collateralInventory[0].sha256='d'.repeat(64);result.normalized.stageDefinitions[0].stage='Changed';
  assert.equal(JSON.stringify(value),before);assert.equal(result.publicProjection.offers.length,0);
});
