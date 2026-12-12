import { readFileSync, existsSync, readdirSync, realpathSync, lstatSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { visibleSalesCollateral } from '../shared/commercial-sales.mjs';

/** Publication approval is separate from draft ingestion. Reject orphan files as
 * well as metadata mismatches before they can ship as publicly reachable assets. */
export function verifyCollateralAssets({ registry, entries, directory }) {
  const released = visibleSalesCollateral(registry, entries);
  if (!Array.isArray(entries) || released.length !== entries.length) throw new Error('Public collateral manifest contains an unreleased or invalid entry.');
  const folder = resolve(directory, 'commercial-collateral');
  const expected = new Map(released.map(entry => [resolve(directory, '.' + entry.destination), entry]));
  const seen = new Set();
  if (existsSync(folder)) {
    if (lstatSync(folder).isSymbolicLink()) throw new Error('Collateral directory symlinks are not permitted.');
    const boundary = realpathSync(folder);
    const visit = path => {
      for (const item of readdirSync(path, { withFileTypes: true })) {
        const current = resolve(path, item.name);
        if (item.isSymbolicLink()) throw new Error('Collateral symlinks are not permitted.');
        const actual = realpathSync(current);
        if (!actual.startsWith(boundary + sep)) throw new Error('Collateral must remain inside its publication directory.');
        if (item.isDirectory()) { visit(current); continue; }
        const entry = expected.get(current);
        if (!item.isFile() || !entry) throw new Error('Unapproved file exists in the collateral publication directory.');
        if (createHash('sha256').update(readFileSync(current)).digest('hex') !== entry.sha256) throw new Error('Collateral bytes no longer match the exact approved version.');
        seen.add(current);
      }
    };
    visit(folder);
  }
  if (seen.size !== expected.size) throw new Error('An approved collateral file is missing from the publication artifact.');
  return { approvedFiles: seen.size, unapprovedFiles: 0 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const registry = JSON.parse(readFileSync(resolve(root, 'shared/commercial-offer-registry.json'), 'utf8'));
  const entries = JSON.parse(readFileSync(resolve(root, 'shared/commercial-collateral.json'), 'utf8'));
  for (const app of ['Emerson_Empire', 'Agency_LandingPage', 'EPDG-Landing-Page']) {
    for (const area of ['public', 'dist']) verifyCollateralAssets({ registry, entries, directory: resolve(root, app, area) });
  }
  console.log('Commercial collateral: exact versions verified; no unapproved public files.');
}
