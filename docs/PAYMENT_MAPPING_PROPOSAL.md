# Batch H payment mapping — private proposal import

The offline `scripts/commercial-payment-mapping.mjs` validates the supplied payment map against all six checksum-verified A–F registries and the existing 119-offer normalized catalog. Original files and normalized private output belong outside this repository. The importer returns an empty public projection and never writes the catalog or calls a payment provider.

Checks cover exact schema, unique IDs, original prices/billing/names/statuses, canonical component references, six original hashes, route totals, unresolved/cyclic aliases and disabled provider/seller fields. Three existing workshop-routing proposals remain unapplied: H-SPK-02→P-INS-02, H-SPK-03→P-INS-03 and D-EDU-02→P-INS-02. Their original referral labels remain unchanged; marketing labels do not make any draft purchasable. All 22 underlying holds remain effective even where routing priority categorizes an item as an alias. Darin's source price is unchanged.

No test/live products or prices, seller assignments, tax codes, external transactions, public offers or new SKUs are created. Existing Eventbrite classes keep their routes. Batch F asset mappings remain separate from source commercial component relationships. The internal course blueprint remains held.

The isolated CRM finance architecture and read-only account evidence are described in the private Batch H handoff. Actual provider testing remains owner-blocked. New financial reporting does not authorize legal terms, delivery availability, invoice issuance, compensation or payment activation.

Reproduce synthetic importer checks with the pinned Node runtime: `node --test scripts/commercial-payment-mapping.test.mjs`. The actual private-source reproducer is supplied in the private handoff; it requires the original six files and verified normalized catalog. Do not copy those originals into build inputs.
