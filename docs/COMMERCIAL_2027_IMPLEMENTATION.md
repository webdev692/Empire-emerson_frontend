# Emerson–James 2027 implementation report

Development date: December 12, 2026 (America/New_York). Status: development and preview preparation; production publication is not authorized. The approved preliminary strategy is sufficient for this work. Work mode's final brand/account audit is a reconciliation dependency, not a prerequisite for technical development.

## Authoritative repository and production map

| Website | Authoritative repository / application | Observed published revision / deploy | Configuration |
|---|---|---|---|
| `theemerson.netlify.app` | `webdev692/Empire-emerson_frontend` / `Emerson_Empire` | `797f867382bba7bdf9d8d9b3a452f472548ad43a` / `6b15f80775b33ef4c32ff3e4` | App-local `netlify.toml`, `npm run build:website`, `dist` |
| `emersonagency.netlify.app` | Same repository / `Agency_LandingPage` | Same revision / `6b15f808642714d10f7f1203` | App-local `netlify.toml`, `npm run build:website`, `dist` |
| `emersonprofessionaldevelopment.netlify.app` | Same repository / `EPDG-Landing-Page` | Same revision / `6b15f809024a33c4bb3c82a5` | App-local `netlify.toml`, `npm run build:website`, `dist` |
| `epdg.netlify.app` | Same repository / `epdg` | `a60899977803e7c5c586e8b5732690744a1010c3` / `6af0ddc0208d400c348cdccd` | Synthetic hosted-practice portal; team SSO required for all deployments; published deploy locked |
| `emerson-crm.netlify.app` | `webdev692/emerson-crm` | `65d1463318397076cdbe21a04b7f3b744e424fab` / `6ae7ce5e81c5dbaee8745b0d` | TanStack Start/Vite, Netlify server + CRM functions, PostgreSQL; non-production SSO protection |

Repository mapping is corroborated by Netlify production deployment `commit_url`, branch and revision, public repository source and existing deployment receipts. Current source main is newer than the deployed revision. Frontend development starts at `2e40f876b4041b34c9812adbf85ef556727a5797`; CRM starts at `7ec3ceb` and includes preexisting undeployed work that must be reviewed before a full CRM production promotion.

The frontend branch is `codex/emerson-james-commercial-2027`, in a dedicated worktree. The original local frontend checkout contains unrelated modified migration files and was left untouched. Backend metadata/source was inspected in `THE-EMERSON-EMPIRE/THE-EMERSON-EMPIRE_Backend` (current owner; older documents use `webdev692`). Its code is not modified in this work. The creative-studio repository is a separate existing platform and is outside this change's implementation scope.

## Existing architecture and integrations

The three marketing sites use React/TypeScript/Vite and a shared public page registry, design system, accessible navigation, authentic media manifest, leadership data, program catalog and prerendering pipeline. Builds produce real HTML per route, canonical metadata, Open Graph/Twitter previews, structured data, sitemaps and true 404s. New work reuses that system rather than rebuilding the websites. Domain-specific colors, emblems and existing photography are retained.

Educational registration is external: 21 weekly classes (seven free, seven $10, seven $20) use existing class-specific Eventbrite links, supplemental Google Forms and the existing fee-waiver form. Internship applications remain on the existing application form. Research includes 49 public works with status qualifications and 10 conference records. Existing Project Studio saves a planning brief locally and intentionally does not perform live intake or payments. Its behavior is preserved.

The current educational portal is a separately restricted synthetic hosted-practice deployment associated with a Railway API. It is not an additional public commercial site. CRM uses an invitation-only staff access layer, separate role grants, audit events, commercial approval stages and protected HR workflows. New commercial records must not be placed in HR or student tables.

Legacy Supabase consultation intake and mirrored Edge Function sources exist in the frontend. They are not assumed to be the current public intake path. Fresh metadata found active Supabase projects and a deployed consultation function newer than an older July receipt. Three legacy core tables lack RLS, but a read-only effective-grant check found no schema usage or table CRUD grants to browser roles or the service role; the connector's blanket exposure advisory does not establish actual public disclosure. Retain this as defense-in-depth review work. No private records were read. All five Netlify Forms inventories were empty despite enabled form-processing toggles.

Duplication: the older service-pricing catalog and new professional service directory coexist for different purposes; their shared navigation points users to the right path. Legacy app form code remains behind its existing boundaries. Existing company leadership biographies are reused as evidence, while personal portfolios add service context. The new 11-stage lead tracking view does not replace the CRM's authoritative offer/proposal approval workflow.

## Development tracker

| Requirement / brand | Repository and implementation files | Status and tests | Remaining dependency / approval |
|---|---|---|---|
| Central services / all five brands | Frontend `shared/CommercialPages.tsx`, `commercial-catalog.ts`, `PublicPageCatalog.tsx` | Implemented; shared prerendered pages and metadata | Final Work mode positioning/content reconciliation; production review |
| Helena portfolio + research/communication | Same; existing `LeadershipData.ts` and approved portrait assets reused | Implemented; credentials in progress remain qualified | Approved public samples, final copy; no invented client work |
| Darin portfolio + operations/sports | Same | Implemented; responsibilities distinguished from coursework and unverified outcomes | Reviewed examples, final profile/social accounts |
| EPDG institutional training | Same | Implemented; group scope and development estimates; class paths preserved | Duration, capacity, revisions, curriculum/license terms |
| Agency education/business resources | Same | Implemented; existing library and class links retained | Reviewed original products; regulated-service verification if later offered |
| Partnerships / sponsorships | Same + inquiry service IDs | Implemented landing pages and separate inquiry categories | Specific proposals, rights, recognition and deliverables approved per engagement |
| Digital marketplace architecture | `commercial-catalog.ts`, `CommercialPages.tsx` | Implemented typed categories/lifecycle; inventory intentionally empty | Original reviewed products, accessible files, rights, prices and fulfillment |
| Customer lead capture | `CommercialIntake.tsx`, `commercial-server.mjs`, per-app `netlify/functions/commercial-intake.mjs` | Implemented validation/proxy, fail-closed defaults, signed challenge, HMAC rate key, retries; security tests | Isolated CRM database and secrets; privacy/retention approval before collection |
| Newsletter | Same + dedicated CRM pending-consent fields | Pending-request infrastructure implemented; no email sent and no active subscription implied | Approved sender/provider, double opt-in/unsubscribe/suppression delivery integration |
| Consultation booking | `CommercialIntake.tsx`, server configuration | Implemented configurable provider links and truthful unavailable state | Connected Calendly has no event types; approve/create actual consultation events |
| Commercial CRM pipeline | CRM repository commercial schema/server/UI/tests | Separate implementation; see CRM report for test and migration evidence | Isolated database migration test, role assignment, review of undeployed main changes |
| UTM / conversion tracking | `commercial-attribution.ts`, form payload, CRM source/stage counts | Implemented consented session attribution and browser event adapter; no PII event payload | Connect approved analytics sink for a persistent visitor-conversion dashboard; cross-site identity intentionally absent |
| Payments / invoicing | CRM architecture documentation; marketplace release boundary | Architecture only; no checkout or live billing activated | Approved provider, sandbox credentials, products/terms, signed webhook/payment ledger and fulfillment |
| SEO / social sharing | Existing prerenderer + portfolio Person/ProfilePage data | Implemented canonical, descriptions, social image, sitemap and structured data for new routes | Final copy and account metadata review |
| Social integration / five brands | `social-profiles.ts`, `SocialDirectory.tsx`, `/connect` | Configurable profile directory; six source-confirmed public links, nine pending slots, no tracking embeds | Work mode confirms remaining accounts and personal publication preferences |
| Accessibility / mobile | Existing design system + `commercial.css`, explicit labels/status/focus/consent controls | Build/lint, automated accessibility and viewport tests; see final evidence | Human assistive-technology review remains useful; automated checks are not a compliance certification |

## Security and data boundaries

Batch A supplied the reviewed public company Facebook Page URLs: The Emerson Empire `https://www.facebook.com/profile.php?id=61589315787826`, The Emerson Agency `https://www.facebook.com/profile.php?id=61589410794050`, and EPDG `https://www.facebook.com/profile.php?id=61589402754217`. The development registry uses those exact numeric identities instead of ambiguous handles or share redirects. Personal Facebook profiles remain pending. Existing Empire LinkedIn/Instagram and Agency Instagram complete the six source-confirmed links. Only public URLs and an audit-reference label are included in source; private account-access records remain outside the repository. No live profile or external directory was changed.

The same focused Facebook correction updates six retained component sources to prevent future cross-brand links: `Emerson_Empire/src/Components/Umbrella/Footer.tsx`; `Agency_LandingPage/src/Components/Umbrella/Contact.tsx`; `Agency_LandingPage/src/Components/Umbrella/Footer.tsx`; `Agency_LandingPage/src/Components/EducationPage/EducationPageFooter.tsx`; `EPDG-Landing-Page/src/components/EPDG/EPDGFooter.tsx`; and `EPDG-Landing-Page/src/components/EPDG/links.ts`. This is a source correction, not a claim that every retained legacy component is rendered on the current public deployment. Social regression tests cover the six active registry links, nine pending entries, exact Facebook query shape and matching company identity in those six files.

No production data changes, migrations, live submissions, emails, registrations, bookings or payments are performed. No new paid subscriptions or runtime dependencies are introduced. Secrets remain server-side. Preview intake cannot be pointed at the production CRM by configuration; only an explicit CRM preview endpoint is accepted in sandbox mode. Public pages cannot authorize CRM staff or reveal HR records. The existing public CSP remains narrow, including same-origin connections and disabled native form actions; no scheduler iframe or analytics embed is added.

Commercial collection is disabled until configured and approved. The commercial information notice describes implemented handling; retention and vendor policies still need company review. New migration files are additive proposals and must be reviewed/applied to an isolated database first. Payment-collected status is not a substitute for verified reconciliation.

Built `release-build.json` manifests include a separate `commercial_development` object referencing `docs/COMMERCIAL_2027_SCOPE.json`: development is authorized, commercial production and live payments are not approved, and intake defaults to disabled. Existing educational-release approval and registration flags remain intact. The artifact scanner checks both boundaries so historical public-release approval cannot be mistaken for authorization to publish or activate the commercial additions.

## Verification record

Final tested/deployed source is `7a88dffedc4fb17a3654243871d6cb4a780a89ec`: all 17 verification groups, 135 public/security/social tests and 126 browser groups passed. All three build/lint/smoke paths, 272 rendered routes and artifact-integrity scans passed. Hosted verification passed all 45 new draft pages and 21 additional checks including exact source manifests, disabled intake and noindex headers. Public draft deployment IDs are `6b1da17f03849593e6f03103`, `6b1da1950f15ac4ebceb2eb7` and `6b1da1a6357e99607d28634f`; immutable preview URLs and production-preservation readbacks are recorded in `docs/OVERNIGHT_FULL_STACK_RELEASE.md`. Later documentation-only receipt commits do not change these tested artifacts.

Initial failures were new-component lint issues (corrected) and historical exact route/portrait counts (updated to explicitly allow the new development scope while preserving the baseline). Browser acceptance uses local built sites and distinctly labeled mocked success responses; that must not be represented as live CRM/booking/payment-provider testing. Hosted empty commercial requests were rejected while collection was disabled; no real customer record, booking, newsletter or payment was created.

## Required configuration and deployment procedure

See [COMMERCIAL_2027_CONFIGURATION.md](COMMERCIAL_2027_CONFIGURATION.md) for server variables, contract, operational gates and draft-deploy commands. Production remains a separate explicit review decision. Do not promote this branch merely because it builds.

1. Reconcile final brand audit and approve customer-facing scope, biography additions, estimates, social profiles and the commercial privacy/retention policy.
2. Review CRM differences from its currently published commit; approve the migration and access assignments. Apply only the additive schema to an isolated empty/synthetic database; verify grants, auth, quotas, idempotency, opt-out and concurrent stages. Configure sandbox-only secrets. Test website → proxy → CRM persistence with synthetic `.invalid` contacts.
3. Configure approved booking event URLs; verify timezone, availability, confirmation and cancellation. Add newsletter confirmation/withdrawal delivery only after sender verification. Keep payments disabled until sandbox provider tests and terms are approved.
4. From clean reviewed commits, run deterministic installs, complete frontend/CRM checks and generate matching draft previews. Recheck navigation, accessibility, original programs and external destinations against those exact artifacts.
5. After explicit production approval, back up/record the prior database and site state. Apply the reviewed non-destructive CRM migration and permissions; deploy CRM code with collection still disabled, verify auth and data separation, then deploy the three marketing artifacts to their mapped sites. Set the approved server variables only in their required contexts/scopes and redeploy. Enable commercial collection only after persistence verification.
6. Preserve `epdg` SSO and deployment lock. Do not deploy the monorepo root as a substitute for the three explicit application builds. Use `[skip netlify]` on commits to prevent unrelated automatic portal deployments; use targeted deployments with exact app/site IDs.
7. Record commit/deploy IDs, smoke results, secret-scan results and configuration names (never values). For recovery, disable commercial intake, prepare a reviewed source revert or compensating correction, rerun checks, then rebuild and redeploy the corrected source. Do not restore or republish an old deployment. Retain commercial tables and audit history; any database correction must be reviewed and non-destructive.
