/** Verify reviewed media bytes, permission scope, responsive markup and private-source isolation. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { attributes, visibleText } from './verify-modern-public.mjs';
import { validatePhotographyAssignments, validateLeadershipPhotography, staffPortraits } from './leadership-photography-checks.mjs';
import { inspectEditorialDocument, renderedMediaLayouts } from './editorial-layout-checks.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const require=createRequire(import.meta.url), sharp=require('../Agency_LandingPage/node_modules/sharp');
const read=path=>readFileSync(resolve(root,path),'utf8');
const raw=read('shared/public-media.json').replaceAll('\r\n','\n'),media=JSON.parse(raw),approval=JSON.parse(read('docs/PUBLIC_MEDIA_PHASE_TWO_APPROVAL.json')),sites=JSON.parse(read('shared/public-sites.json'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(approval.permission,'APPROVED_BY_FOUNDER');
const phaseFour=JSON.parse(read('docs/PUBLIC_MEDIA_PHASE_FOUR_APPROVAL.json'));
assert.equal(approval.manifestSha256,'51766b36a26eb99701da641c5527fd9bea2c9e1ed3529d4b9a114c88117d5e0e','Historical media authorization must remain intact');
assert.equal(phaseFour.historical_manifest_sha256,approval.manifestSha256);
assert.equal(digest(raw),phaseFour.manifest_sha256,'Media changed after additive Phase Four approval');
assert.equal(phaseFour.new_assets,0);
assert.equal(phaseFour.epdg_placements_unchanged,true);
assert.deepEqual(phaseFour.added_placements,[
 {entity:'TEE',path:'/project-studio',assetId:'tee-project-clarity',role:'editorial',presentation:'banner'},
 {entity:'TEE',path:'/project-studio',assetId:'tee-shared-handoff',role:'editorial',presentation:'feature'},
 {entity:'TEA',path:'/project-studio',assetId:'tea-organized-records',role:'editorial',presentation:'banner'},
 {entity:'TEA',path:'/small-business',assetId:'tea-financial-context',role:'editorial',presentation:'feature'},
]);
assert.deepEqual(media.placements.slice(-4),phaseFour.added_placements);
const historicalMedia={...media,placements:media.placements.slice(0,-4)};
assert.equal(digest(JSON.stringify(historicalMedia,null,2)+'\n'),approval.manifestSha256,'All historical artwork, EPDG placements and photography must remain exact');
assert.deepEqual(phaseFour.reviewed_counts,{...approval.reviewedCounts,placements:approval.reviewedCounts.placements+4});
assert.deepEqual(media.assets.map(a=>a.id),approval.assets);
assert.equal(media.assets.length,37);assert.equal(new Set(approval.assets).size,37);
assert.equal(media.assets.filter(a=>a.kind==='portrait').length,7);
assert.equal(media.assets.flatMap(asset=>asset.files).length,268,'Reviewed unique media variant count');
assert.equal(new Set(media.assets.flatMap(asset=>asset.files.map(file=>file.src))).size,268,'Media variant paths must be unique');
const photography=validatePhotographyAssignments(media);
assert.ok(!/drive\.google|googleDrive|sourceSha|permissions|@gmail|localSourcePath|C:\\/i.test(raw),'Private source metadata must remain outside public bundles');
const roles={'lyric-helena-emerson':new Set(['lyric-helena-emerson-executive','lyric-helena-emerson-plum']),'darin-latrelle-james':new Set(['darin-latrelle-james-option-b']),...Object.fromEntries(Object.entries(staffPortraits).map(([subject,id])=>[subject,new Set([id])]))};
let verifiedFiles=0,renderedPlacements=0,founderPortraits=0;
const editorialStyles=new Set();
for(const asset of media.assets){
 assert.ok(['brand','editorial','portrait'].includes(asset.kind));
 assert.ok(asset.alt.trim() && asset.title.trim());
 assert.ok(asset.width>0 && asset.height>0);
 assert.ok(asset.files.some(f=>f.format==='webp') && asset.files.some(f=>f.format==='jpeg'));
 if(asset.kind==='portrait')assert.equal(asset.caption,'','No visible portrait caption authorized');
 assert.ok(new Set(asset.files.filter(f=>f.format==='webp').map(f=>f.width)).size>=2);
}
for(const [entity,site] of Object.entries(sites)){
 const placements=media.placements.filter(p=>p.entity===entity),manifest=JSON.parse(read(`${site.app}/dist/public-routes.json`));
 const expectedFiles=new Set();
 const retained=media.retainedAssets.filter(item=>item.entities.includes(entity));
 for(const assetId of new Set([...placements,...retained].map(item=>item.assetId))){
  const asset=media.assets.find(a=>a.id===assetId);assert.ok(asset,'Reference has no reviewed asset');
  for(const file of asset.files){
   assert.match(file.src,/^\/media\/[a-z0-9-]+\.(webp|avif|jpg)$/);
   assert.ok(file.bytes<200000,'Public image exceeds the 200 KB variant budget');
   assert.ok(Math.abs(file.height-Math.round(file.width*asset.height/asset.width))<=1,'Image distorted or cropped');
   expectedFiles.add(basename(file.src));
   for(const folder of ['public','dist']){const bytes=readFileSync(resolve(root,site.app,folder,file.src.slice(1)));assert.equal(bytes.length,file.bytes);assert.equal(digest(bytes),file.sha256,'Public asset differs from reviewed bytes');}
   const meta=await sharp(resolve(root,site.app,'dist',file.src.slice(1))).metadata();
   assert.equal(meta.width,file.width);assert.equal(meta.height,file.height);
   assert.ok(!meta.exif && !meta.xmp && !meta.iptc,'Private metadata must not be bundled');verifiedFiles++;
  }
 }
 for(const placement of placements){
  const asset=media.assets.find(a=>a.id===placement.assetId);
  assert.equal(placement.role,asset.kind);
  if(placement.role==='portrait')assert.ok(roles[placement.subject]?.has(asset.id),'Wrong or unidentified subject');
  if(placement.path!=='*')assert.ok(manifest.routes.some(r=>r.path===placement.path),'Unknown placement page');
  const html=read(`${site.app}/dist/${placement.path==='*'||placement.path==='/'?'':placement.path.slice(1)+'/'}index.html`);
  const files=asset.files.map(f=>f.src),picture=[...html.matchAll(/<picture\b[^>]*>([\s\S]*?)<\/picture>/gi)].find(m=>files.some(src=>m[1].includes(src)));
  assert.ok(picture,`Missing rendered media: ${entity} ${asset.id}`);
  assert.match(picture[1],/type="image\/webp"/i);assert.match(picture[1],/srcset="/i);assert.match(picture[1],/sizes="/i);
  const img=attributes(picture[1].match(/<img\b([^>]*)>/i)[1]);assert.equal(img.alt,asset.kind==='brand'?'':asset.alt);
  if(placement.role==='editorial'){
   assert.equal(img.loading,placement.presentation==='banner'?'eager':'lazy');
   if(placement.presentation)assert.ok(renderedMediaLayouts(html).some(p=>p.assetId===asset.id&&p.presentation===placement.presentation),'Missing reviewed image presentation');
   else {assert.ok(visibleText(html).includes(asset.title));assert.ok(visibleText(html).includes(asset.caption));}
  }
  if(placement.role==='portrait'){
   const figure=[...html.matchAll(/<figure\b[^>]*>([\s\S]*?)<\/figure>/gi)].find(m=>files.some(src=>m[1].includes(src)));
   assert.ok(figure && !/<figcaption\b/i.test(figure[1]),'Portrait must have no visible caption');
  }
  renderedPlacements++;
 }
 for(const route of manifest.routes.filter(item=>item.path==='/leadership'||item.path.startsWith('/leadership/'))){
  validateLeadershipPhotography(read(`${site.app}/dist/${route.path.slice(1)}/index.html`),{entity,path:route.path,media});
 }
 for(const route of manifest.routes){
  const html=read(`${site.app}/dist/${route.path==='/'?'':route.path.slice(1)+'/'}index.html`);
  const inspected=inspectEditorialDocument(html,{entity,path:route.path,media});founderPortraits+=inspected.founderPortraits;
  inspected.styles.forEach(style=>editorialStyles.add(style));
  for(const match of html.matchAll(/<picture\b([^>]*)>/gi)){
   const id=attributes(match[1])['data-media-id'],asset=media.assets.find(a=>a.id===id);assert.ok(asset,'Undeclared picture');
   if(asset.kind==='editorial')assert.ok(placements.some(p=>p.path===route.path&&p.assetId===id),'Rendered editorial image missing from reviewed placement registry');
  }
 }
 for(const directory of ['public/media','dist/media'])assert.deepEqual(readdirSync(resolve(root,site.app,directory)).sort(),[...expectedFiles].sort(),'Unreviewed media file in public source or built artifact');
}
assert.equal(verifiedFiles,approval.reviewedCounts.deployedCopies,'All reviewed asset copies must exist across the three public sites');
assert.equal(renderedPlacements,phaseFour.reviewed_counts.placements,'All historical and additive placements render');
assert.equal(founderPortraits,13,'Retain the 10 baseline founder portraits and reuse one approved portrait on each new professional portfolio');
assert.deepEqual([...editorialStyles].sort(),['banner','card','feature','research','story']);
console.log(JSON.stringify({passed:true,assets:media.assets.length,photography,verifiedFiles,renderedPlacements,founderPortraits,editorialStyles:[...editorialStyles],maximumVariantBytes:Math.max(...media.assets.flatMap(a=>a.files).map(f=>f.bytes))},null,2));
