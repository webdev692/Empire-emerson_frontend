# Batch I sales metadata and public catalog controls

Development only, December 12, 2026. Batch I is private sales collateral and integration metadata. It adds no commercial identifier, price, source-status change, alias override, Stripe object or Eventbrite event. The runtime offer registry and collateral manifest remain empty. Darin's Operations Review retains its original proposed $49 price.

## Import boundary

`scripts/commercial-sales-source-adapter.mjs` validates all 119 references against the six original commercial registries, the separately validated Batch H proposal and the eight referenced source hashes. It checks the 119-row master CSV, 26 featured drafts, six unchanged product/package references, 15 content concepts, 19 archive members and 11 proposed stage definitions. It does not write, fetch, publish, schedule, grant approval or mutate any source. The original registries, handbook, master catalog, asset bytes, source receipts and normalized sales metadata stay in the private owner-review workspace outside this repository.

Five sales route labels retain a proposed route while Batch H's effective route is held. The importer records this discrepancy and preserves the effective hold. A proposed canonical mapping never changes an existing canonical ID. Sales stages are draft metadata; the CRM's current evidence and access policies remain authoritative.

## Customer catalog

`shared/CommercialCatalog.tsx` reuses the existing design system and professional-services route. Provider, service-area and pricing filters operate only on publicly released canonical offers. Preview-only, held and draft records and bundles with withheld components are excluded. Aliases do not appear as extra packages, and class tiers keep their existing registration routes. A release may permit an inquiry without permitting checkout. There is no purchase control.

The runtime JSON must equal its public projection even in preview builds. Hiding an unreleased item in the UI is insufficient: it must never enter a browser bundle. Filters use native labeled controls, keyboard-operable reset, a live result count and a responsive layout. The default empty state links to existing inquiry, classes and free resources without displaying draft prices or private catalog counts.

## Collateral release configuration

`shared/commercial-collateral.json` is an empty public manifest. Never import the Batch I source registry or original owner-review files into it. A future entry requires a customer-safe catalog, brochure, prospectus or presentation; released status; canonical released offer references; exact version, SHA-256 and destination; matching registry version and offer references in its approval descriptor; and affirmative publication, rights, accessibility and professional-identity review. Internal catalogs, approval registers, combined proposal/discovery files and operating assumptions are not allowed collateral types.

Approved destinations have the same-origin immutable form `/commercial-collateral/<id>/<version>/<sha256>.pdf`, or `.pptx` for an approved presentation. External Drive, query-string, fragment, credential-bearing and mutable URLs are excluded. No public asset exists at these paths now. A later approved release must supply the matching file in each applicable app's public output; the shared manifest currently applies to all three public apps. `verify-commercial-collateral.mjs` rejects missing, altered, symlinked and orphan files in that publication directory before and after the normal website build. A changed source/version/destination requires renewed approval.

These controls verify the approved bytes and configuration; they do not themselves grant rights or certify PDF accessibility. Ten supplied PDFs have no observed tagged-structure marker, and the mixed proposal DOCX contains an internal discovery worksheet. Those source-review findings require owner/Work remediation before any publication. No source file was edited or permission changed.

## Attribution and verification

Approved collateral clicks use the existing optional measurement adapter. Only bounded collateral ID/version, canonical offer, service, sanitized campaign labels and event ID are emitted; no title, URL, recipient, discovery text, household record or instructor information is sent. Consent and privacy signals still apply, and duplicate clicks for the same asset/version/page/campaign are suppressed. No external collector was activated.

Run the existing pinned `npm run check:public`; it now includes sales-source and catalog tests plus collateral artifact verification. `scripts/commercial-catalog-browser-checks.mjs` exercises real controls at 1440, 390 and 320 pixels using explicitly fictional loopback fixtures, separate from deployed inventory. The normal commercial browser suite still checks the actual built pages. All provider operations, live checkout and original educational integrations remain unchanged.

Release requires the existing staged owner review. Recover through a reviewed forward correction, with all new collection/payment flags off; preserve existing educational routes and immutable CRM records. This change needs no dependency, database migration or new route.
