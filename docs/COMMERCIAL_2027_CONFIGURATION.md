# Commercial development configuration

This development branch implements the December 12, 2026 preliminary Emerson–James strategy. It is not production publication approval. Work mode owns final content and profile reconciliation. The existing class catalog, research archive, applications and portal access controls are preserved.

## Server-only configuration

Configure each marketing site's **Functions** scope. Do not use `VITE_`, `PUBLIC_` or `NEXT_PUBLIC_` prefixes. Keep production and sandbox secrets different. A site variable overrides a shared variable only within overlapping scopes. No values belong in Git or evidence reports.

| Name | Meaning |
|---|---|
| `COMMERCIAL_INTAKE_MODE` | Unset disables collection. `sandbox` is allowed only outside production and only toward an Emerson CRM preview. `production` requires production deployment context and the established CRM hostname. |
| `COMMERCIAL_CRM_INTAKE_URL` | Approved HTTPS CRM `/api/commercial/intake` URL; previews must use an explicit preview hostname ending `--emerson-crm.netlify.app`. No query, credentials or redirect. |
| `COMMERCIAL_INTAKE_TOKEN` | 43–128 base64url characters generated from at least 32 random bytes; dedicated server-to-server intake bearer secret shared with the corresponding CRM environment. |
| `COMMERCIAL_FORM_SECRET` | Independent random secret of at least 32 characters for timed form challenges and daily network-address HMACs. |
| `COMMERCIAL_PRIVACY_APPROVED` | `true` only after the company approves the notice, retention schedule, access assignments and processor configuration. |
| `COMMERCIAL_BOOKING_HELENA_URL` | Exact approved event link, not a scheduler homepage. Optional. |
| `COMMERCIAL_BOOKING_DARIN_URL` | Exact approved event link. Optional. |
| `COMMERCIAL_BOOKING_TRAINING_URL` | Reserved; currently ignored while owner-confirmed instructor capacity is pending. A URL cannot bypass the institutional scheduling pause. |
| `COMMERCIAL_BOOKING_PARTNERSHIP_URL` | Exact approved Empire partnership-discovery event link. Optional. |
| `COMMERCIAL_BOOKING_GENERAL_URL` | Exact approved general-project event link. Optional. |
| `COMMERCIAL_NEWSLETTER_ACTIONS_MODE` | Separate withdrawal/confirmation switch: unset is off; `sandbox` targets a CRM preview; `production` requires the published CRM and production context. Keep this available for existing subscriptions when new intake is closed. |
| `COMMERCIAL_CRM_NEWSLETTER_ACTION_URL` | Approved HTTPS CRM `/api/commercial/newsletter-action` URL. Same preview/production hostname restrictions as intake. Uses the existing server-only intake bearer. |

Booking permits HTTPS links on Calendly, Google Calendar, or Microsoft booking hosts already represented by configurable adapters. No calendar is created, embedded or booked. The connected Calendly account has no active or inactive event types as of inspection, so no live consultation slot is configured. Add a new provider through a reviewed hostname change, never an arbitrary user-supplied redirect.

## Intake contract

All three sites call their own `/.netlify/functions/commercial-intake`. GET returns availability, a signed short-lived challenge and configured booking links. POST accepts JSON with a maximum streamed size of 16 KB. The server fixes the company identity to the deploying site, validates fields and consent, filters campaign labels, rejects honeypot/too-fast/expired challenges and adds a daily HMAC rate key. Raw network addresses are not forwarded to or stored in the lead record. Existing hosting security logs are a separate provider concern.

The server forwards only to the approved CRM endpoint with bearer authentication, a 12-second timeout and redirects forbidden. Native HTML form submission remains prohibited by the existing CSP; JavaScript uses same-origin fetch, with no CORS expansion. The original blanket form interception now exempts only the explicitly marked commercial form. Existing program forms and their boundaries are unchanged.

Server payload fields: `idempotencyKey`, `kind`, `brand`, `service`, `name`, `email`, `organization`, `message`, `contactConsent`, `newsletterConsent`, `privacyVersion`, `attribution`, `rateKey`. Services: `research-communication`, `operations-sports`, `institutional-training`, `educational-resources`, `partnership`, `sponsorship`, `digital-resources`, `general`. Newsletter names and messages are optional; newsletter consent is required. Inquiry name, valid email, 20–2,000-character message and contact consent are required.

Successful receipt is displayed only after the CRM confirms `{ok: true, reference}`. A timeout does not claim success; retries retain the idempotency key. CRM tests require synthetic addresses ending `.invalid` in sandbox. Newsletter requests remain pending confirmation and send no email. Phase II implements separate subscription, confirmation, preference, withdrawal and suppression records. Delivery still requires an approved provider/sender and sandbox delivery proof before marketing activation.

Phase II adds optional `offerId`, validated against the reviewed registry projection and selected service. Unknown or withheld IDs fail closed. Optional newsletter `preferences` contains `brands` (`helena`, `darin`, `TEE`, `TEA`, `EPDG`) and `topics` from the service enum; it is accepted only with separate newsletter consent. `kind: consultation` requires the inquiry fields plus `consultation: {type, timeZone, preferredWindow}`. Types are `helena`, `darin`, `partnership`, `training`, `general`; the time zone must be a valid IANA identifier and the preferred window is at most 300 characters. This records a request, never a booking, calendar hold or invitation.

`/.netlify/functions/commercial-newsletter` accepts POST only, same-origin JSON, a maximum streamed 4 KB body, and `{action,token,preferences?}`. Actions are `confirm`, `unsubscribe`, `preferences`. The 43-character random capability is generated by CRM, stored there only as a hash and limited by purpose/expiry. Frontend confirmation/preference routes receive it in the URL fragment, immediately clear the fragment and retain the capability only in component memory. Opening a link never changes consent. The public proxy forwards only approved fields and reports success only after persistence. Tokens must never be placed in query strings, analytics, logs, screenshots or newsletter subject lines. New intake being disabled does not disable configured withdrawal actions. CRM's corresponding mode names are `sandbox` and `live`; the website's production mode is named `production`.

## Measurement and attribution

Campaign collection is off by default and respects Do Not Track and Global Privacy Control. Consent choice alone is stored locally; approved campaign labels stay in session storage. Withdrawal clears stored campaign values and event deduplication keys. Only bounded `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `utm_id`, `content_id`, `placement_id` labels and a pathname may accompany an inquiry. Email-like values, arbitrary query strings and URLs are excluded. Never put personal data in campaign names.

The browser emits consented `emerson:conversion` custom events for `service_view`, `inquiry_success`, `newsletter_request`, `consultation_request`, and `booking_click`. Payloads contain a random event ID, service, optional canonical offer ID and filtered campaign context, never contact or form fields. Identical event/service/offer/campaign combinations are deduplicated within bounded session storage. This is an integration adapter, **not a connected analytics dashboard**. CRM receives attribution on actual leads. Financial conversion reporting must derive from authenticated persisted events; a browser event never proves proposal acceptance, payment or recognized revenue. Each site has independent consent/session storage; cross-domain user identity is not stitched. Do not interpret missing attribution as a direct-channel sale or zero conversions.

## Marketplace, payments and invoicing

Marketplace categories and a typed resource model exist; the product inventory is deliberately empty. No product is invented, offered for purchase or delivered. Publish a product only after content, rights, accessibility, license, price and fulfillment review. The initial offer amounts are development/testing estimates, not checkout prices.

No live payment processor or card collection is activated. See the CRM commercial implementation documentation for the approval and payment reconciliation boundary. Future payments must use an approved hosted checkout or hosted invoice, server-side price IDs, test credentials in an isolated environment, signed idempotent webhook processing and a verified payment ledger. A browser success redirect or manually selected pipeline stage must never prove payment. Payment, refund, tax, currency, license and fulfillment terms require review before activation. No new paid subscription is added by this branch.

## Preview and release gates

1. Build from the exact reviewed commit with pinned Node `22.23.1` and npm `11.17.0`; use `npm ci` without lockfile updates.
2. Run `npm run check:public` and the browser harness. Validate all three apps and keep the educational portal out of deployment scope.
3. Deploy a **draft** per app using its existing site ID, `--no-build`, explicit `--dir dist`, and `--functions netlify/functions`; omit `--context` because it is incompatible with `--no-build`. Never use `--prod` or `--prod-if-unlocked` during review.
4. The safe default has intake disabled. End-to-end provider testing requires an isolated CRM database, reviewed additive migration and sandbox-only secrets. Do not use production HR, applicant or student records as test data.
5. Review the matching previews, public content, social accounts, data handling, retention, newsletter delivery and consultation event links. Reconcile Work mode's audit.
6. Only after explicit production approval, deploy the CRM changes and verified non-destructive schema first, then the three marketing builds. Preserve all currently locked/access-controlled portal settings. Record exact commit/deploy IDs and compare published IDs afterward.
7. Recover by disabling commercial intake, preparing a reviewed source revert or compensating correction, running the required checks, and rebuilding and redeploying the corrected source. Do not restore or republish an old deployment. Keep new commercial tables and audit history; use a reviewed compensating migration instead of deleting data.

### Exact marketing-site deployment commands (run only after production approval)

Run from a clean checkout of the approved frontend commit. Replace the toolchain path only if the pinned tools have moved; do not change their versions. `--prod` below is documentation for the later approved release, not an action performed in this implementation.

```powershell
$toolchain = 'C:\Users\lhele\Documents\ChatGPT\The Emerson Empire Project\.tools'
$nodeExe = Join-Path $toolchain 'node-v22.23.1-win-x64\node.exe'
$npmCli = Join-Path $toolchain 'npm-11.17.0\package\bin\npm-cli.js'
$netlifyCli = Join-Path $toolchain 'netlify\node_modules\netlify-cli\bin\run.js'
$env:Path = (Split-Path $nodeExe) + ';' + $env:Path
$repoRoot = (Get-Location).Path
if (git status --porcelain) { throw 'Use a clean reviewed checkout.' }
$approvedCommit = (git rev-parse HEAD).Trim()
& $nodeExe $npmCli ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Root install failed.' }
$sites = @(
  @{ App='Emerson_Empire'; Id='32b31e79-2259-4ca8-8f62-7177fa4099cd' },
  @{ App='Agency_LandingPage'; Id='0ddddc2b-73e3-4496-a704-a605b7ea92be' },
  @{ App='EPDG-Landing-Page'; Id='63f6b0f8-2c0f-4e66-91f4-b4e755a76b3b' }
)
foreach ($site in $sites) {
  Push-Location (Join-Path $repoRoot $site.App)
  try {
    & $nodeExe $npmCli ci --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'Application install failed.' }
  } finally { Pop-Location }
}
& $nodeExe $npmCli run check:public
if ($LASTEXITCODE -ne 0) { throw 'Required verification failed.' }
# Run the documented browser suite and verify matching draft previews before this loop.
foreach ($site in $sites) {
  Push-Location (Join-Path $repoRoot $site.App)
  try {
    & $nodeExe $netlifyCli deploy --no-build --dir dist --functions netlify/functions --site $site.Id --prod --message "Reviewed Emerson-James release $approvedCommit" --json
    if ($LASTEXITCODE -ne 0) { throw 'Deployment failed; stop and inspect before continuing.' }
  } finally { Pop-Location }
}
```

Before those commands, complete the CRM report's migration/configuration procedure and verify the actual provider connection in sandbox. The public proxy cannot traverse Netlify's preview team-SSO gate merely with its application bearer token. A reviewed hosting-level service-access mechanism or other approved protected test path is required for hosted end-to-end testing; do not relax CRM SSO to make a test pass. No such mechanism is configured by this branch.

After the commands, inspect each Netlify published deploy's revision/state, visit its canonical site and verify existing class/waiver/application/research routes plus the new lead path. Record an approved synthetic verification inquiry only if separately allowed at activation. Do not include the `epdg` portal in the deployment loop. A changed runtime secret requires redeploying the corresponding function; never print that secret in shell arguments, logs or reports.
