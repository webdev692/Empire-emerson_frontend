import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { basename, dirname, relative, resolve, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { projectOfferRegistry, validateOfferRegistry } from '../shared/commercial-offer-registry.mjs';
import { adaptOriginalRegistry } from './commercial-source-adapter.mjs';
import { adaptProductRegistry, validatePrivateProductMetadata } from './commercial-product-source-adapter.mjs';

export const expectedCommercialSources = Object.freeze([
  { fileName: 'Helena_Batch_A_Offer_Registry.json', ownerBrand: 'HELENA', expectedOffers: 24, sourceVersion: '2026-12-12-batch-a-draft' },
  { fileName: 'Darin_Batch_B_Offer_Registry.json', ownerBrand: 'DARIN', expectedOffers: 24, sourceVersion: '2026-12-12-batch-b-draft' },
  { fileName: 'Emerson_Empire_Batch_C_Offer_Registry.json', ownerBrand: 'TEE', expectedOffers: 20, sourceVersion: '2026-12-12-batch-c-draft' },
  { fileName: 'Emerson_Agency_Batch_D_Offer_Registry.json', ownerBrand: 'TEA', expectedOffers: 24, sourceVersion: '2026-12-12-batch-d-draft' },
  { fileName: 'EPDG_Batch_E_Offer_Registry.json', ownerBrand: 'EPDG', expectedOffers: 24, sourceVersion: '2026-12-12-batch-e-draft' },
  { fileName: 'Emerson_James_Batch_F_Product_Registry.json', ownerBrand: null, expectedOffers: 3, sourceVersion: '2026-12-12-batch-f-v0.9-owner-review', kind: 'product-assets' },
]);
const digest = value => createHash('sha256').update(value).digest('hex');

/**
 * Imports canonical fixtures, five service registries and the private product registry.
 * Original source files are not copied into the repository or browser artifacts.
 * Changed formats or review gates stop for a reviewed adapter; raw sources remain private.
 */
export function importCommercialSources(sources, { expectedSources = expectedCommercialSources, preview = true } = {}) {
  if (!Array.isArray(sources) || sources.length !== expectedSources.length) throw new Error('All expected original registry source files are required; no partial catalog can replace the runtime artifact.');
  const names = sources.map(source => source.fileName);
  if (new Set(names).size !== names.length) throw new Error('Duplicate source filename.');
  const receipts = [];
  const offers = [];
  const readinessRecords = [];
  const sourceMetadata = [];
  const productAssetRegistries = [];
  for (const expected of expectedSources) {
    const source = sources.find(item => item.fileName === expected.fileName);
    if (!source || typeof source.contents !== 'string') throw new Error(`Missing original source: ${expected.fileName}`);
    let parsed;
    try { parsed = JSON.parse(source.contents); } catch { throw new Error(`Invalid source JSON: ${expected.fileName}`); }
    let adapted;
    if (expected.kind === 'product-assets') adapted = adaptProductRegistry(parsed, expected);
    else if (parsed?.schemaVersion === 1 && Array.isArray(parsed.offers) && !expected.sourceVersion) adapted = { offers: parsed.offers, sourceVersion: 'canonical-fixture', sourceStatus: 'Explicit canonical flags', records: null };
    else adapted = adaptOriginalRegistry(parsed, expected);
    parsed = { offers: adapted.offers };
    if (parsed.offers.length !== expected.expectedOffers) throw new Error(`Source count mismatch: ${expected.fileName}`);
    const sha256 = digest(source.contents);
    for (const offer of parsed.offers) {
      if (!offer || (expected.ownerBrand !== null && offer.ownerBrand !== expected.ownerBrand)) throw new Error(`Source owner mismatch: ${expected.fileName}`);
      offers.push({ ...offer, source: { fileName: expected.fileName, sha256, recordId: offer.id } });
    }
    receipts.push({ fileName: expected.fileName, sha256, count: parsed.offers.length, sourceVersion: adapted.sourceVersion, sourceStatus: adapted.sourceStatus });
    if (adapted.records) readinessRecords.push(...adapted.records.map(record => ({ fileName: expected.fileName, sha256, ownerBrand: expected.ownerBrand ?? adapted.offers.find(offer => offer.id === record.id).ownerBrand, ...record })));
    if (adapted.metadata) sourceMetadata.push({ fileName: expected.fileName, sha256, ...adapted.metadata });
    if (adapted.productMetadata) productAssetRegistries.push({ fileName: expected.fileName, sha256, newOfferIds: adapted.offers.map(offer => offer.id), ...adapted.productMetadata });
  }
  const owners = new Map(offers.map(offer => [offer.id, offer.ownerBrand]));
  for (const offer of offers) for (const component of offer.bundleComponents ?? []) if (component.deliveryBrand === null) component.deliveryBrand = owners.get(component.offerId) ?? null;
  const registryVersion = `v1-${digest(JSON.stringify(receipts)).slice(0, 24)}`;
  const candidate = { schemaVersion: 1, registryVersion, offers };
  const validation = validateOfferRegistry(candidate, { expectedOfferCount: expectedSources.reduce((total, item) => total + item.expectedOffers, 0) });
  if (!validation.valid) throw new Error(`Registry validation failed: ${validation.errors.join('; ')}`);
  const productAssetValidation = productAssetRegistries.map(metadata => ({ fileName: metadata.fileName, ...validatePrivateProductMetadata(metadata, offers, metadata.newOfferIds) }));
  const normalizationDiagnostics = sourceMetadata.flatMap(source => Object.entries(source.proposedLegacyAliases).map(([from, to]) => {
    const prior = offers.find(offer => offer.id === from), proposed = offers.find(offer => offer.id === to);
    if (!prior || !proposed || from === to) throw new Error('Proposed normalization reference is unresolved or self-referencing.');
    return { sourceFile: source.fileName, from, to, approvalRequired: true, applied: false, samePriceBasis: ['currency', 'kind', 'amountMinor', 'interval'].every(key => prior.price[key] === proposed.price[key]), identicalScope: JSON.stringify(prior.scope) === JSON.stringify(proposed.scope), affectedComponentParents: offers.filter(offer => offer.bundleComponents.some(component => component.offerId === from)).map(offer => offer.id), note: 'Proposed normalization only; preserve original IDs, scopes, aliases, orders and receipts until explicit integration approval.' };
  }));
  const registry = projectOfferRegistry(candidate, { preview });
  return {
    registry, privateRegistry: candidate,
    report: {
      schemaVersion: 1, registryVersion, mode: preview ? 'preview' : 'public',
      sourceCount: receipts.length, sourceOfferCount: offers.length, uniqueOfferIds: new Set(offers.map(offer => offer.id)).size,
      projectedOfferCount: registry.offers.length, withheldOfferCount: offers.length - registry.offers.length,
      bundleComponentCount: offers.reduce((total, offer) => total + offer.bundleComponents.length, 0),
      aliasCount: offers.filter(offer => offer.canonicalOfferId).length,
      relatedReferenceCount: offers.reduce((total, offer) => total + (offer.relatedOfferIds?.length ?? 0), 0),
      heldOfferCount: offers.filter(offer => offer.status === 'hold').length,
      existingRegistrationReferenceCount: offers.filter(offer => offer.existingPublicCatalog).length,
      existingClassRouteCount: sourceMetadata.reduce((total, source) => total + source.existingClassRoutes.length, 0),
      checkoutEnabled: false, sourceReceipts: receipts,
      readinessRecords, sourceMetadata, normalizationDiagnostics, productAssetRegistries, productAssetValidation,
      notes: ['Source price numbers are converted exactly from USD to integer cents; scopes and exclusions are retained.', 'Source planning labels do not override owner-review public_status:draft.', 'Held/draft offers and bundles with withheld components are excluded.', 'Aliases resolve to their canonical offer and are not separate billable sales.', 'A bundle is one external sale; unspecified quantities and allocations remain unspecified.', 'Contracting entity keys do not establish legal ownership or tax treatment.'],
    },
  };
}

async function main(args) {
  const accepted = ['--source-dir', '--output', '--report', '--public'];
  if (args.some((arg, index) => arg.startsWith('--') && (!accepted.includes(arg) || (arg !== '--public' && (!args[index + 1] || args[index + 1].startsWith('--')))))) throw new Error('Usage: --source-dir DIRECTORY --output FILE --report FILE [--public]');
  const value = flag => args[args.indexOf(flag) + 1];
  if (!['--source-dir', '--output', '--report'].every(flag => args.includes(flag))) throw new Error('Source directory, output and external validation report are required.');
  const sourceDir = resolve(value('--source-dir'));
  const output = resolve(value('--output'));
  const reportPath = resolve(value('--report'));
  const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const insideRepository = path => { const child = relative(repositoryRoot, path); return child === '' || (!child.startsWith('..') && !isAbsolute(child)); };
  if (insideRepository(sourceDir) || insideRepository(reportPath)) throw new Error('Original registry inputs and the detailed private validation report must remain outside the source repository.');
  if (output === reportPath || expectedCommercialSources.some(source => resolve(sourceDir, source.fileName) === output || resolve(sourceDir, source.fileName) === reportPath)) throw new Error('Output paths must not overwrite original sources or each other.');
  const sources = await Promise.all(expectedCommercialSources.map(async source => ({ fileName: basename(source.fileName), contents: await readFile(resolve(sourceDir, source.fileName), 'utf8') })));
  const imported = importCommercialSources(sources, { preview: !args.includes('--public') });
  // All sources and the complete graph pass before either destination is written.
  await mkdir(dirname(output), { recursive: true });
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(output, `${JSON.stringify(imported.registry, null, 2)}\n`, 'utf8');
  await writeFile(reportPath, `${JSON.stringify(imported.report, null, 2)}\n`, 'utf8');
  process.stdout.write(`Validated ${imported.report.uniqueOfferIds} source offers; projected ${imported.report.projectedOfferCount}; checkout disabled.\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main(process.argv.slice(2)).catch(error => { process.stderr.write(`${error.code === 'ENOENT' ? 'Original registry source file is unavailable; no artifact was replaced.' : error.message}\n`); process.exitCode = 1; });
