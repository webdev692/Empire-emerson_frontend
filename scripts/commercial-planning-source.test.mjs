import test from 'node:test';
import assert from 'node:assert/strict';
import { importPlanningSource, parsePlanningCalendar, planningCalendarFields } from './commercial-planning-source-adapter.mjs';

const clone = value => structuredClone(value);
function fixture() {
  const commercialRegistry={schemaVersion:1,registryVersion:'synthetic-private119',offers:Array.from({length:119},(_,i)=>({id:'X-SYN-'+String(i+1).padStart(3,'0')}))};
  const priorRegistryReceipts=Array.from({length:6},(_,i)=>({fileName:'synthetic-'+i+'.json',sha256:String(i).repeat(64),offerCount:i===5?19:20}));
  const source={
    version:'synthetic-planning-draft',
    status:'Planning and private integration only; no external application, publication, payments, or production deployment',
    catalog_policy:'Synthetic planning only; no public approval or SKU creation.',offers:[],
    prior_offer_counts:Object.fromEntries(priorRegistryReceipts.map(item=>[item.fileName,item.offerCount])),prior_total_offer_ids:119,new_offer_ids:0,total_offer_ids:119,public_status:'draft',live_checkout_enabled:false,
    channels:Array.from({length:9},(_,i)=>({channel_id:'G-CH-'+(81+i),channel:'Synthetic channel',brand:'Synthetic owner',status:'Synthetic private plan',existing_offer_ids:[commercialRegistry.offers[i].id],release_gate:'Explicit owner approval',validation_target:'Synthetic validation',suggested_owner:'Synthetic owner'})),
    affiliate_candidates:Array.from({length:7},(_,i)=>({candidate_id:'G-AFF-'+(81+i),program:'Synthetic candidate',brand:'Synthetic owner',status:'Research only',published_commission:'Unverified synthetic text, not revenue',eligibility_and_restrictions:'Synthetic restrictions',proposed_content:'Synthetic draft',source_ids:['S01'],approved_account:false,affiliate_url:null,public_status:'draft',live_checkout_enabled:false})),
    publishing_pipeline:Array.from({length:5},(_,i)=>({planning_id:'G-PUB-'+(81+i),brand:'Synthetic owner',working_title:'Synthetic manuscript concept',audience:'Synthetic readers',proposed_ebook_price_usd:1.23,proposed_print_price_usd:4.56,related_offer_id:commercialRegistry.offers[9+i].id,manuscript_plan:'Incomplete synthetic manuscript',status:'concept_only',isbn:null,listing_url:null,public_status:'draft',live_checkout_enabled:false})),
    newsletter:{proposed_name:'Synthetic digest',status:'Free opt-in draft',frequency:'Synthetic schedule',no_purchase_or_signup_for_free_resource:true,no_import_from_recruiting_student_waiver_or_client_data:true},
    membership:{status:'hold_concept_only',proposed_price_usd_per_month:10,new_offer_id:null,minimum_validation:'Synthetic demand, rights and capacity review',live_checkout_enabled:false},
    editorial_plan:Array.from({length:12},(_,i)=>({week_start_et:new Date(Date.UTC(2027,0,5+i*7)).toISOString().slice(0,10),brand:'Synthetic owner',topic:'Synthetic "quoted" topic, sample',related_offer_id:commercialRegistry.offers[14+i].id,teaching_angle:'Fictional example',repurpose:'Synthetic alternative',anchor:'Synthetic draft',suggested_owner:'Synthetic owner',status:'draft_not_scheduled',published_url:null})),
    sources:Array.from({length:26},(_,i)=>({source_id:'S'+String(i+1).padStart(2,'0'),title:'Synthetic source',url:'https://reference.example.invalid/'+i,checked_date:'2026-12-12'})),
    validation:{prior_registry_files:priorRegistryReceipts.map(item=>({filename:item.fileName,sha256:item.sha256})),referenced_ids:[],all_references_resolve:true,no_duplicate_existing_ids:true,no_new_commercial_ids:true},
    scenario_assumptions:{method:'Synthetic arithmetic only; no financial recognition.',scenarios:Array.from({length:3},(_,i)=>({name:'Synthetic'+i,helena_orders:1,darin_orders:0,agency_orders:0,epdg_orders:0,empire_license_orders:0,sponsored_workshops:0,ebook_royalty_units:0,affiliate_cash_usd:2,product_receipts_usd:10,sponsor_receipts_usd:0,ebook_royalty_receipts_usd:0,total_receipts_usd:12,direct_payment_fees_usd:1,nonlabor_cost_usd:2,support_and_delivery_hours:0.1,valued_labor_usd:3,contribution_before_shared_overhead_marketing_tax_usd:6}))}
  };
  source.validation.referenced_ids=commercialRegistry.offers.slice(0,26).map(item=>item.id);
  const calendarRows=source.editorial_plan.map(row=>Object.fromEntries(planningCalendarFields.map(key=>[key,row[key]])));
  return {source,options:{commercialRegistry,priorRegistryReceipts,calendarRows,expectedVersion:source.version}};
}
function csv(rows) {
  const escape=value=>'"'+String(value).replaceAll('"','""')+'"';
  return planningCalendarFields.join(',')+'\r\n'+rows.map(row=>planningCalendarFields.map(key=>escape(row[key])).join(',')).join('\r\n')+'\r\n';
}
test('planning imports remain separate from119 commercial references with empty public projections',()=>{
  const f=fixture(), before=clone(f);
  const result=importPlanningSource(f.source,f.options);
  assert.deepEqual(f,before);
  assert.equal(result.report.planningIdentifiers,21);
  assert.equal(result.report.referencedCommercialIds,26);
  assert.equal(result.normalized.commercialCatalog.offerCount,119);
  assert.equal(result.normalized.commercialCatalog.modified,false);
  assert.deepEqual(result.publicProjection,{schemaVersion:1,affiliates:[],publications:[],editorial:[],membership:null});
  assert.doesNotMatch(JSON.stringify(result.publicProjection),/Synthetic|G-AFF|X-SYN/);
  result.normalized.channels[0].channel='Mutation';
  assert.equal(f.source.channels[0].channel,'Synthetic channel');
});
test('new SKUs, checkout, public approval and unsupported source versions fail closed',()=>{
  for(const change of [s=>{s.offers=[{id:'G-SKU-81'}];},s=>{s.new_offer_ids=1;},s=>{s.total_offer_ids=120;},s=>{s.live_checkout_enabled=true;},s=>{s.public_status='approved';},s=>{s.validation.no_new_commercial_ids=false;},s=>{s.version='changed';},s=>{s.extra=true;}]){
    const f=fixture();change(f.source);assert.throws(()=>importPlanningSource(f.source,f.options));
  }
});
test('all six prior registry hashes and source counts must match',()=>{
  for(const change of [f=>{f.source.validation.prior_registry_files[0].sha256='f'.repeat(64);},f=>{f.options.priorRegistryReceipts[0].offerCount=21;},f=>{f.source.prior_offer_counts['synthetic-0.json']=21;},f=>{f.source.validation.prior_registry_files[1]=clone(f.source.validation.prior_registry_files[0]);},f=>{f.options.commercialRegistry.offers.pop();}]){
    const f=fixture();change(f);assert.throws(()=>importPlanningSource(f.source,f.options));
  }
});
test('planning identifiers and related commercial/source references cannot be duplicated or unresolved',()=>{
  for(const change of [s=>{s.channels[1].channel_id=s.channels[0].channel_id;},s=>{s.channels[0].existing_offer_ids=['X-MISSING-999'];},s=>{s.channels[0].existing_offer_ids.push(s.channels[0].existing_offer_ids[0]);},s=>{s.validation.referenced_ids.pop();},s=>{s.affiliate_candidates[0].source_ids=['S99'];},s=>{s.sources[0].url='https://user:secret@reference.example.invalid/';}]){
    const f=fixture();change(f.source);assert.throws(()=>importPlanningSource(f.source,f.options));
  }
});
test('affiliate applications, provider links and public approvals remain unclaimed',()=>{
  for(const change of [s=>{s.affiliate_candidates[0].approved_account=true;},s=>{s.affiliate_candidates[0].affiliate_url='https://affiliate.example.invalid/tracking';},s=>{s.affiliate_candidates[0].public_status='approved';},s=>{s.affiliate_candidates[0].live_checkout_enabled=true;}]){
    const f=fixture();change(f.source);assert.throws(()=>importPlanningSource(f.source,f.options),/Affiliate/);
  }
});
test('book and membership concepts cannot create listings, ISBNs, SKUs or checkout',()=>{
  for(const change of [s=>{s.publishing_pipeline[0].isbn='invented';},s=>{s.publishing_pipeline[0].listing_url='https://book.example.invalid/';},s=>{s.publishing_pipeline[0].status='published';},s=>{s.membership.new_offer_id='G-SKU-81';},s=>{s.membership.status='approved';},s=>{s.membership.live_checkout_enabled=true;}]){
    const f=fixture();change(f.source);assert.throws(()=>importPlanningSource(f.source,f.options));
  }
});
test('newsletter and free-resource separation cannot permit importing protected lists',()=>{
  for(const key of ['no_purchase_or_signup_for_free_resource','no_import_from_recruiting_student_waiver_or_client_data']){
    const f=fixture();f.source.newsletter[key]=false;assert.throws(()=>importPlanningSource(f.source,f.options),/Newsletter/);
  }
});
test('editorial rows must match the exact CSV and remain unscheduled',()=>{
  for(const change of [f=>{f.options.calendarRows[0].topic='changed';},f=>{f.source.editorial_plan[0].published_url='https://published.example.invalid/';},f=>{f.source.editorial_plan[0].status='scheduled';},f=>{f.source.editorial_plan[1].week_start_et='2027-01-13';f.options.calendarRows[1].week_start_et='2027-01-13';}]){
    const f=fixture();change(f);assert.throws(()=>importPlanningSource(f.source,f.options));
  }
});
test('CSV parsing supports original UTF8 BOM and quoted commas but rejects malformed/formula rows',()=>{
  const f=fixture(),content=csv(f.options.calendarRows);
  assert.deepEqual(parsePlanningCalendar(content),f.options.calendarRows);
  assert.deepEqual(parsePlanningCalendar('\uFEFF'+content),f.options.calendarRows);
  for(const invalid of [content.replace('week_start_et','wrong'),content+'"unfinished',content.replace('Synthetic ""quoted"" topic, sample','=WEBSERVICE(""https://invalid.example"")'),content.replace('Synthetic ""quoted"" topic, sample','@malformed'),content+'\0']) assert.throws(()=>parsePlanningCalendar(invalid));
});
test('scenario arithmetic is validated without creating financial or sales records',()=>{
  const f=fixture();assert.equal(importPlanningSource(f.source,f.options).report.financialRecognition,'none; illustrative arithmetic only');
  for(const change of [s=>{s.scenario_assumptions.scenarios[0].total_receipts_usd=13;},s=>{s.scenario_assumptions.scenarios[0].contribution_before_shared_overhead_marketing_tax_usd=7;},s=>{s.scenario_assumptions.scenarios[0].helena_orders=1.5;},s=>{s.scenario_assumptions.scenarios[0].affiliate_cash_usd=-1;}]){
    const changed=fixture();change(changed.source);assert.throws(()=>importPlanningSource(changed.source,changed.options));
  }
});
