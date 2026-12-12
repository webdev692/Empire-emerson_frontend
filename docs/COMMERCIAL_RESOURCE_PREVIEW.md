# Controlled digital resource preview

The existing `/resource-marketplace` route contains reusable product-detail and authorized-resource components. It remains in development. `shared/digital-resource-products.ts` contains an empty public metadata list; the six original packages and their draft copy, prices and assets remain outside the repository and public build. There are no checkout buttons, payment links or public draft downloads.

## Content and release configuration

A future product card requires separately approved public metadata: product ID, exact version, title, summary, audience, formats, accessibility limitations, permitted use and support. Both `status: approved` and `publicationApproved: true` are required, together with an eligible public-approved canonical offer of the same ID in the commercial registry. Drafts, held records, inquiry-only offers, aliases and existing public classes cannot become product cards. Free-resource labels must match an approved zero-price free offer; paid resources use entitlement access. `downloadApproved` is a separate card control; the server independently validates the exact released version and current authorization on every request. Metadata approval cannot activate delivery, payments or a license.

Public metadata must not contain private package contents, storage keys, capability tokens, customer data or owner-review text. Never copy the private registry into a frontend configuration. Preserve actual accessibility limitations; a searchable PDF is not automatically a tagged accessible PDF. Product versions and packages require their own content, rights, license, support and accessibility review.

Free approved resources use a direct explicit download request without purchase, email collection or newsletter consent. Paid resources require an authorized access link and server-confirmed entitlement. Internal bundle components do not independently establish a customer license.

## Server-only environment

Configure only in an isolated reviewed preview; defaults are off:

- `COMMERCIAL_PRODUCTS_MODE`: `sandbox` only. Production mode/context and published deploys are rejected.
- `COMMERCIAL_CRM_PRODUCTS_URL`: exact approved CRM preview HTTPS origin with `/api/commercial/products`, no query, credentials or port. Production CRM is rejected.
- `COMMERCIAL_INTAKE_TOKEN`: approved server-only bearer shared with the isolated CRM receiver. Never use a frontend-prefixed variable or place a value in documentation.

CRM additionally requires its isolated database, product release, entitlement and private storage configuration. The frontend cannot approve these. Do not point a development preview at production data or private assets that lack release approval.

Each existing marketing application has `netlify/functions/commercial-products.mjs`, backed by one shared proxy. Function rate limits allow 20 requests per IP/domain per minute. Hosting request metadata is handled by the platform; application code does not log raw tokens, identities or asset contents.

## Request and delivery contract

`POST /.netlify/functions/commercial-products` requires the exact same Origin and JSON content type. The server chooses a fixed CRM suffix and forwards only these fields, with server-side bearer authentication:

| Action | Client fields | CRM suffix |
|---|---|---|
| `claim` | `token` | `/claim` |
| `free-download` | `productId`, `version` | `/free-download` |
| `download` | `token`, `productId`, `version` | `/download` |

Capability tokens are exactly 43 base64url characters. Client data cannot select a URL, storage key, filename, price or recipient. Request bodies are capped at 2 KiB. Redirects are forbidden. GET does not claim access or download content.

An access link uses `/resource-marketplace#token=…`. The component immediately removes the token fragment into memory, never storage, analytics or query parameters. Opening a link performs no request. The visitor explicitly checks access; only a validated `ready` response exposes download controls. Each subsequent explicit download is reauthorized by the CRM. Reloading clears in-memory access and requires the original current link again.

Binary responses are bounded to 4 MiB and require a safe quoted ASCII attachment filename with an extension matching the approved MIME type. PDF and ZIP/container signatures are checked. Supported types are PDF, ZIP, plain text, Markdown, DOCX and XLSX. Other formats, inline content, oversized bodies, mismatched declared lengths and malformed entitlement responses fail closed. Response headers set `no-store`, `no-referrer`, `nosniff` and no-index controls. Successful delivery is shown only after the complete validated response reaches the browser; this does not certify that the visitor opened or saved the file.

The supplied six products are reviewed as complete ZIP packages. CSV templates remain inside those packages; standalone CSV delivery is not enabled. The CRM verifies the approved package's exact byte length, SHA256 and MIME signature on every download before consuming access. A hash mismatch cannot consume a capability. Other future formats require separate release approval; no supplied draft package is currently downloadable.

## Verification and limits

Run the pinned Node command `node --test scripts/commercial-products.test.mjs` and the existing `npm run check:public` suite. The permanent browser harness includes token stripping, explicit claim, separate download action, non-delivery on authorization failure, no capability storage/measurement, mobile reflow and accessibility. Browser fixtures use a fictional PDF; no customer purchase or private package is created or delivered.

`node scripts/resource-access-development-check.mjs` additionally verifies the actual EPDG React development StrictMode entry point. It covers effect replay, same-page token changes, explicit action and truthful authorization failure. Use the existing Playwright installation through `PLAYWRIGHT_MODULE` and select an evidence directory with `RESOURCE_EVIDENCE_DIR`. The check blocks external requests and uses a mocked expired capability; it cannot deliver private assets.

The CRM's separate product integration suite covers real local HTTP/PostgreSQL persistence with synthetic data and a memory storage adapter. Actual hosted storage, live payment/provider operations, production entitlement issuance and external mail remain separate approval/configuration dependencies. No production deployment is authorized by this document.
