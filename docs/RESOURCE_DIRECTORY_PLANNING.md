# Resource directory, newsletter identity and membership planning

The existing `/resource-marketplace` page now contains a reusable resource-directory section and a membership-in-development section. No new public page, commercial offer, subscription, affiliate account or paid service is created.

`shared/resource-directory.ts` starts with an empty public resource list and a null, unapproved optional newsletter name. The original planning document, candidate providers, draft commission statements, proposed membership fee, publishing concepts and unscheduled editorial rows stay outside the repository. All existing 119 commercial records retain their separate source review; this planning configuration cannot add or change them.

## Future listing controls

An approved public resource requires title, provider, purpose, audience, source URL, destination, source-check date, access conditions and relationship classification. Publication and source-verification approvals must both be explicit. A referral link also requires relationship approval and a reviewed disclosure. An affiliate link additionally requires an approved account and a separately approved affiliate URL. Missing approvals or empty affiliate URLs do not produce links.

The component displays source-check dates and provider sources. Approved commercial disclosures appear immediately before the corresponding link. Commercial links use `sponsored nofollow noopener noreferrer`; all provider navigation suppresses the referrer. Invalid/non-HTTPS URLs, credential-bearing URLs, fragments (including access capabilities), numeric IP hosts, localhost-style hosts, `.local`/`.internal` hosts and common personal-data query parameters are rejected. Canonical source URLs and independent links cannot contain recognized campaign or affiliate query parameters. The component adds no tracking parameters, pixels, click telemetry or external script.

These fields do not perform provider verification automatically. A reviewer must verify the destination, access conditions, relationship, account and public wording before setting approval flags. Provider terms may change; the displayed check date records the review rather than guaranteeing continuing eligibility or availability.

## Newsletter and free access

The existing newsletter route keeps its current wording unless a public newsletter name is explicitly approved. No supplied draft name, frequency or editorial schedule is published. Existing five brand preferences and eight service topics remain unchanged because the planning source supplies no additional topic identifiers.

Free educational resources retain their existing access routes. Reading resources or expressing interest does not imply newsletter permission. The newsletter still requires its own explicit consent, and a request remains pending confirmation. No recruiting, student, internship, fee-waiver or client data is imported into this flow. No external email or subscription is activated by this work.

Membership remains `concept-only`: no purchase, enrollment, recurring price or member-access gate is available. The optional newsletter link is separate from free-resource access. Publishing concepts and editorial rows do not create live listings, ISBNs, events, scheduled posts or subscriptions.

## Verification

Run `node --test scripts/resource-directory-planning.test.mjs` with the repository's pinned Node toolchain. The tests use synthetic provider records and cover default-empty configuration, missing approvals, unsafe URLs, affiliate disclosure gates, membership controls, separate newsletter consent and unchanged commercial-registry bytes. `npm run check:public` includes this suite. The browser harness verifies all three brands, inactive directory links, concept-only membership and explicit newsletter preferences without real submissions.

The existing payment-provider block, product release gates and institutional capacity hold remain unchanged. Configuration approval and production review are separate steps; this document authorizes neither publishing a provider relationship nor enabling a payment or membership flow.

## Late Agency preservation correction

The final rendered-page review identified older Agency tax-preparation inquiry copy and active May 2026 guide prices. The existing `/tax-preparation` address now presents document-readiness education and official IRS VITA/TCE, free-filing and preparer-information links. Its paid-service inquiry CTA and price table were removed. About/founder copy distinguishes historical experience from current availability; the approved historical biography remains.

The existing Agency `/services-pricing` address and modern service-page availability sections now use an explicit, empty list of educational offer IDs. A future item also requires the current registry's public approval, canonical ownership by TEA and educational-resources service classification. This does not authorize tax-return preparation. Historical IDs do not map automatically to current offerings. Current Agency prices and direct guide promotion are held; the historical catalog, all original guide PDF bytes and file URLs remain intact pending owner review. TEE and EPDG historical catalog presentation is unchanged by this focused correction.

Existing class registration, fee-waiver, internship and official resource destinations remain available. `scripts/agency-tax-readiness.test.mjs` verifies rendered routes, metadata, retained official links, current approval gates and the absence of paid-tax promotion. `scripts/services-catalog.test.mjs` continues to verify the historical source counts, recorded prices and exact PDF hashes while checking the Agency presentation hold separately.
