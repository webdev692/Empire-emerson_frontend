import test from 'node:test';
import assert from 'node:assert/strict';
import {importReleaseControl,parseReleaseFinancialCases,releaseGateColumns,releaseAcceptanceColumns,releaseProductColumns,releaseRoadmapColumns,releaseForecastColumns} from './commercial-release-control-adapter.mjs';

// Synthetic records only: no private source offer names, collateral, URLs or hashes.
function fixture() {
  const ids=Array.from({length:119},(_,i)=>`Z-SYN-${String(i+1).padStart(3,'0')}`);
  const files=Array.from({length:6},(_,i)=>({fileName:`Synthetic_${i}.json`,sha256:String(i+1).repeat(64),content:{offers:[]}}));
  const legacy=Object.fromEntries([14,15,16].map((i,j)=>[ids[i],ids[44+j]]));
  files[4].content.proposed_legacy_alias_map=legacy;
  const offers=[],catalog=[],mappings=[],sales=[];
  for(let i=0;i<119;i++) {
    const sourceStatus=i<22?'launch':i<67?'pilot':i<81?'inquiry':i<97?'referral':'hold',held=sourceStatus==='hold';
    const ownerBrand=i<25?'HELENA':i<50?'DARIN':i<70?'TEE':i<94?'TEA':'EPDG',brand={HELENA:'Helena',DARIN:'Darin',TEE:'Empire',TEA:'Agency',EPDG:'EPDG'}[ownerBrand];
    const canonical=i<13?ids[30+i]:i===100?ids[43]:ids[i],existing=[17,18,19].includes(i),price=existing?[0,10,20][i-17]:i===20?250:49;
    const original={id:ids[i],name:`Synthetic offer ${i}`,price_usd:price,billing:existing?'per_participant':'fixed',status:sourceStatus,canonical_offer_id:canonical===ids[i]?null:canonical,component_offer_ids:i===50?ids.slice(51,68):[],related_offer_ids:i===68?ids.slice(69,96):[],existing_public_catalog:existing,public_status:'draft',live_checkout_enabled:false};
    const file=files[Math.floor(i/20)];file.content.offers.push(original);
    const proposed=legacy[ids[i]]??canonical,route=existing?'Existing Eventbrite only':canonical!==ids[i]||proposed!==ids[i]?'Alias only — no independent price':held?'Hold — no checkout':'Proposed fixed price; release gate';
    const state=held?'Hold':proposed!==canonical?'Legacy map review':canonical!==ids[i]?'Alias only':existing?'Existing route only':'Candidate — not released';
    offers.push({offer_id:ids[i],brand,name:original.name,price_usd:price,billing:original.billing,source_status:sourceStatus,source_canonical_offer_id:canonical,proposed_canonical_offer_id:proposed,payment_route_proposal:route,effective_review_state:state,review_decision:'Pending',source_file:file.fileName,source_sha256:file.sha256,component_offer_ids:[...original.component_offer_ids],public_status:'draft',live_checkout_enabled:false,release_authorized:false,source_match_h_i:true});
    catalog.push({id:ids[i],ownerBrand,title:original.name,price:{amountMinor:price*100,currency:'USD'},status:held?'hold':'draft',canonicalOfferId:original.canonical_offer_id,bundleComponents:original.component_offer_ids.map(offerId=>({offerId})),existingPublicCatalog:existing,publication:{previewApproved:false,publicApproved:false,checkoutApproved:false},contractingEntityKey:null,source:{fileName:file.fileName,sha256:file.sha256,recordId:ids[i]}});
    mappings.push({offerId:ids[i],currentCanonicalOfferId:canonical,proposedCanonicalOfferId:proposed,proposedRoute:route,effectiveRoute:held?'Hold — no checkout':route,sourcePrice:price,originalSourceStatus:sourceStatus,currentStatus:held?'hold':'draft',componentOfferIds:[...original.component_offer_ids],publicationApproved:false,checkoutEnabled:false,legalSellerVerified:false,providerConfigured:false,approvalRequired:true});
    sales.push({offer_id:ids[i],name:original.name,price_usd:price,billing:original.billing,source_status:sourceStatus,source_file:file.fileName,proposed_canonical_offer_id:proposed,payment_route:route,component_offer_ids:[...original.component_offer_ids],public_status:'draft',live_checkout_enabled:false});
  }
  files[4].content.existing_class_routes=Array.from({length:21},(_,i)=>({class_reference:`SYN-CLASS-${String(i+1).padStart(2,'0')}`,offer_id:ids[17+Math.floor(i/7)],eventbrite_event_id:null,duration_minutes:[60,90,120][Math.floor(i/7)],advertised_base_usd:[0,10,20][Math.floor(i/7)]}));
  const products=ids.slice(97,103).map((id,i)=>({id,brand:'Synthetic owner',title:`Synthetic product ${i}`,price:49,version:'0.9.0',asset_files:Array.from({length:i===5?9:2},(_,n)=>({filename:`synthetic-${n}.txt`})),package_sha256:String(i+1).repeat(64),release:'Owner, rights and accessibility review required.',public_status:'draft',live_checkout_enabled:false}));files[5].content.product_assets=products;
  const asRows=(columns,rows)=>rows.map(row=>columns.map(key=>row[key]));
  const gates=Array.from({length:30},(_,i)=>({gate:`J${String(i+1).padStart(2,'0')}`,priority:'P1',due_or_phase:'After review',topic:'Synthetic gate',suggested_owner:'Unassigned reviewer',state:'Open',acceptance_evidence:'Synthetic acceptance requirement',source:'Synthetic private source',stop_rule:'No action until authorized'}));
  const acceptance=Array.from({length:20},(_,i)=>({test:`T${String(i+1).padStart(2,'0')}`,area:'Synthetic acceptance',evidence_state:'Reported pass',observed_evidence:'Synthetic report only',gate:'J01/J30',remaining_acceptance:'Independent execution required'}));
  const productRows=products.map(asset=>({offer_id:asset.id,brand:asset.brand,name:asset.title,price_usd:asset.price,version:asset.version,payloads:asset.asset_files.length,integrity:'Synthetic reported hash match',correction:'Synthetic required correction',release_condition:asset.release,state:'Not approved',package_sha256:asset.package_sha256}));
  const roadmap=Array.from({length:5},(_,i)=>({stage:String(i),window:'After approval',focus:'Synthetic focus',gates:'J01–J30',scope:'No commitment',actions:'Private review only',exit_condition:'Exact evidence required'}));
  const forecast=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map(month=>({month,conditional_gross:100,held_offer_gross:10,modeled_fee:3,direct_cost:4,helena_delivery_hours:2,darin_delivery_hours:2,economic_result:-27,helena_overage:0}));
  const sources=Object.fromEntries(['A','B','C','D','E','F','G','H','I','Fpack','Hpack','Ipack','Hmodel','WorkC','WorkIntegration','WorkF','WorkH','WorkGates','WorkLog','Tech','Folder'].map(key=>[key,`https://drive.google.com/file/d/synthetic_${key}/view`]));
  const counts=key=>offers.reduce((out,row)=>({...out,[row[key]]:(out[row[key]]??0)+1}),{});
  const source={version:'2026-12-12-batch-j-owner-review',purpose:'Synthetic private overlay',as_of:'2026-12-12',offer_count:119,new_offer_ids:0,released_new_offers:0,status_counts:counts('source_status'),brand_counts:counts('brand'),explicit_source_aliases:14,unapplied_legacy_aliases:structuredClone(legacy),source_reference_count:58,class_reference_count:21,product_count:6,product_payload_occurrences:19,all_source_prices_statuses_names_billing_match:true,all_source_hashes_match:true,technical_archive_manifest_matches:237,work_finance_audit:'Source-reported tests; not rerun here',latest_reported_frontend_revision:'a'.repeat(40),latest_reported_crm_revision:'b'.repeat(40),launch_authorized:false,provider_testing_authorized:false,live_checkout_enabled:false,production_deployment_authorized:false,gate_columns:releaseGateColumns,gates:asRows(releaseGateColumns,gates),technical_acceptance_columns:releaseAcceptanceColumns,technical_acceptance:asRows(releaseAcceptanceColumns,acceptance),offers,product_qa_columns:releaseProductColumns,product_qa:asRows(releaseProductColumns,productRows),roadmap_columns:releaseRoadmapColumns,roadmap:asRows(releaseRoadmapColumns,roadmap),forecast_snapshot_columns:releaseForecastColumns,forecast_snapshot:asRows(releaseForecastColumns,forecast),sources,pilot_candidate:{id:ids[20],price_usd:250,delivery_hours:6,selling_hours:1,charges:2,illustrative_rate:0.029,illustrative_fixed_fee:0.3,labor_value_usd_per_hour:30,nonlabor_cost_unverified:true,target_margin:0.1,revenue_not_forecast:true,release_authorized:false},record_policy:'Named decisions remain in authoritative records; no actions.'};
  return {source,context:{commercialRegistry:{registryVersion:'synthetic-private-v1',offers:catalog},sourceFiles:files,paymentProposal:{activationEnabled:false,mappings},salesSource:{release_status:'owner_review_only',all_offers:sales,sources:Object.fromEntries(files.map(file=>[file.fileName,file.sha256]))},financialCases:Array.from({length:11},(_,i)=>({caseName:`Synthetic case ${i}`,reportedFinding:'Source-reported weakness',acceptanceCriterion:'Synthetic acceptance requirement',testedByImporter:false,financialEffect:'none'})),pilotOfferId:ids[20]}};
}
const execute=value=>importReleaseControl(value.source,value.context);
const reject=(mutate,pattern)=>{const value=fixture();mutate(value.source,value.context);assert.throws(()=>execute(value),pattern);};
const freeze=value=>{if(value&&typeof value==='object'){Object.freeze(value);Object.values(value).forEach(freeze);}return value;};

test('validates119 unchanged synthetic references,22 holds and original graph counts without publishing',()=>{
  const {report,normalized,publicProjection}=execute(fixture());
  assert.equal(report.offerReferences,119);assert.equal(report.sourceHolds,22);assert.equal(report.explicitAliases,14);assert.equal(report.unappliedNormalizations,3);assert.equal(report.sourceReferenceOccurrences,58);assert.equal(report.componentReferences,17);assert.equal(report.relatedReferences,27);assert.equal(report.classMetadataRows,21);assert.equal(report.weeklyClassHours,31.5);
  assert.deepEqual(publicProjection,{schemaVersion:1,offers:[],products:[],releaseDecisions:[],pilot:null});assert.equal(normalized.privatePilot.rehearsalOnly,true);
});
test('gate and reported test states never grant authorization or become executed checks',()=>{
  const value=fixture();value.source.gates[0][5]='Approved';value.source.technical_acceptance[0][2]='Pass';const result=execute(value);
  assert.equal(result.normalized.gates[0].state,'Approved');assert.equal(result.normalized.gates[0].decisionAuthorized,false);assert.equal(result.normalized.gates[0].stateIsAuthorization,false);assert.equal(result.normalized.technicalAcceptance[0].executedByImporter,false);
  assert.ok(Object.values(result.normalized.authorization).every(value=>value===false));assert.equal(result.normalized.historicalEvidence.reverifiedByImporter,false);
});
test('preserves private pilot price and exact per-charge rounding while unknown costs prevent final contribution',()=>{
  const pilot=execute(fixture()).normalized.privatePilot;
  assert.equal(pilot.price_usd,250);assert.equal(pilot.illustrativeFees,7.86);assert.equal(pilot.illustrativeValuedLabor,210);assert.equal(pilot.illustrativeContributionBeforeUnknownCosts,32.14);assert.equal(pilot.illustrativeDirectCostCeiling,7.14);assert.equal(pilot.finalContribution,null);assert.equal(pilot.confirmedReceipts,0);assert.equal(pilot.committedOrders,0);
  for(const change of [p=>{p.price_usd=251;},p=>{p.charges=0;},p=>{p.charges='2';},p=>{p.labor_value_usd_per_hour=null;},p=>{p.nonlabor_cost_unverified=false;},p=>{p.release_authorized=true;}])reject(s=>change(s.pilot_candidate),/pilot assumptions/);
});
test('rejects changed original prices, status, billing, names and source hashes',()=>{
  for(const [key,value]of [['price_usd',59],['source_status','pilot'],['billing','annual'],['name','Changed'],['source_sha256','e'.repeat(64)]])reject(s=>{s.offers[0][key]=value;},/Original offer/);
  reject((s,c)=>{c.salesSource.all_offers[0].price_usd=59;},/Sales source/);
  reject((s,c)=>{c.commercialRegistry.offers[0].price.currency='EUR';},/canonical source/);
});
test('rejects extra or duplicate IDs and altered aggregate counts',()=>{
  reject(s=>{s.offers[0].offer_id='Z-NEW-999';},/119 unchanged/);
  reject(s=>{s.offers[1].offer_id=s.offers[0].offer_id;},/119 unchanged/);
  reject(s=>{s.new_offer_ids=1;},/create offers/);
  reject(s=>{s.status_counts.hold=21;},/22 holds/);
  reject(s=>{s.source_reference_count=59;},/reference totals/);
});
test('held aliases are denied before canonical resolution and legacy proposals cannot mutate identity',()=>{
  const result=execute(fixture());const held=result.normalized.offers[100];assert.equal(held.effective_review_state,'Hold');assert.equal(held.effectivePaymentRoute,'Hold — no checkout');assert.equal(held.canonicalMutationApproved,false);
  reject(s=>{s.offers[100].effective_review_state='Alias only';},/hold or route/);
  reject((s,c)=>{c.paymentProposal.mappings[100].effectiveRoute='Alias only — no independent price';},/hold must override/);
  reject((s,c)=>{c.commercialRegistry.offers[14].canonicalOfferId=s.offers[14].proposed_canonical_offer_id;},/canonical identity/);
  reject(s=>{s.unapplied_legacy_aliases[s.offers[14].offer_id]=s.offers[47].offer_id;},/unapplied proposals/);
});
test('rejects changed component links and payment activation',()=>{
  reject(s=>{s.offers[50].component_offer_ids.reverse();},/Component/);
  reject((s,c)=>{c.paymentProposal.mappings[0].providerConfigured=true;},/Payment proposal/);
  reject((s,c)=>{c.paymentProposal.activationEnabled=true;},/Inactive/);
  reject((s,c)=>{c.commercialRegistry.offers[0].publication.previewApproved=true;},/approval boundary/);
});
test('existing class metadata cannot create events, new checkouts or alter approved tiers',()=>{
  const result=execute(fixture());assert.equal(result.normalized.classMetadata.newEvents,0);assert.equal(result.normalized.classMetadata.newCheckouts,0);
  reject((s,c)=>{c.sourceFiles[4].content.existing_class_routes[0].eventbrite_event_id='new-event';},/class references/);
  reject((s,c)=>{c.sourceFiles[4].content.existing_class_routes[0].duration_minutes=90;},/class references/);
  reject((s,c)=>{c.sourceFiles[4].content.existing_class_routes[0].advertised_base_usd=25;},/class references/);
  reject((s,c)=>{s.offers[97].payment_route_proposal='Existing Eventbrite only';c.paymentProposal.mappings[97].proposedRoute='Existing Eventbrite only';c.salesSource.all_offers[97].payment_route='Existing Eventbrite only';},/Non-class/);
});
test('product correction plans preserve version0.9.0 and require independent rights/accessibility/quality approval',()=>{
  for(const product of execute(fixture()).normalized.productRevisions){assert.equal(product.preserveOriginal,true);assert.equal(product.newVersionRequired,true);for(const key of ['ownerApproved','rightsApproved','accessibilityApproved','qualityApproved','distributionApproved'])assert.equal(product[key],false);}
  reject(s=>{s.product_qa[0][4]='1.0.0';},/product version/);
  reject(s=>{s.product_qa[0][10]='f'.repeat(64);},/product version/);
  reject(s=>{s.product_qa[0][9]='Approved';},/product version/);
});
test('rejects public, provider or deployment authorization and unknown schema',()=>{
  for(const field of ['launch_authorized','provider_testing_authorized','live_checkout_enabled','production_deployment_authorized'])reject(s=>{s[field]=true;},/grant authority/);
  reject(s=>{s.offers[0].release_authorized=true;},/not release authorization/);
  reject(s=>{s.public_url='https://example.invalid/';},/schema/);
});
test('validates30 gates,20 test areas and exact private source URL shapes',()=>{
  reject(s=>{s.gates[1][0]='J01';},/30-gate/);
  reject(s=>{s.technical_acceptance[0][4]='J99';},/technical acceptance/);
  reject(s=>{s.gate_columns=['wrong'];},/table schema/);
  for(const url of ['https://drive.google.com/file/d/example/view#token=secret','https://drive.google.com/file/d/example/view?auth=secret','https://unverified.invalid/','javascript:alert(1)'])reject(s=>{s.sources.A=url;},/source links/);
});
test('forecast is reported conditional metadata, rejects invalid month/blank amounts, and recognizes zero revenue',()=>{
  const result=execute(fixture());assert.equal(result.normalized.reportedForecast.approvedForActualFinance,false);assert.equal(result.normalized.reportedForecast.recognizedRevenue,0);
  reject(s=>{s.forecast_snapshot[0][0]='2027-13';},/forecast/);
  for(const missing of [null,'',undefined,NaN])reject(s=>{s.forecast_snapshot[0][1]=missing;},/forecast/);
  reject(s=>{s.forecast_snapshot[0][3]=-1;},/forecast/);
  reject((s,c)=>{c.financialCases[0].testedByImporter=true;},/not executed tests/);
});
test('financial case parser retains source-reported weaknesses without executing workbook formulas',()=>{
  const rows=fixture().context.financialCases;
  const table='| Case | Work observed | Passing acceptance criterion |\n|---|---|---|\n'+rows.map(row=>`| ${row.caseName} | ${row.reportedFinding} | ${row.acceptanceCriterion} |`).join('\n')+'\n';
  assert.deepEqual(parseReleaseFinancialCases(table),rows);assert.throws(()=>parseReleaseFinancialCases(table+table),/one financial/);assert.throws(()=>parseReleaseFinancialCases(table.replace('| Synthetic case 10 | Source-reported weakness | Synthetic acceptance requirement |\n','')),/11 unique/);
});
test('originals remain unchanged and all normalized plans are detached private copies',()=>{
  const value=freeze(fixture()),before=JSON.stringify(value),result=execute(value);result.normalized.gates[0].state='Changed';result.normalized.offers[0].name='Changed';result.normalized.productRevisions[0].version='Changed';result.normalized.financialCases[0].caseName='Changed';assert.equal(JSON.stringify(value),before);assert.equal(result.publicProjection.offers.length,0);
});
