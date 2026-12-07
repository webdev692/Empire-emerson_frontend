# Approved 21-class catalog publication — December 6, 2026

<!-- class-catalog-publication:797f867382bba7bdf9d8d9b3a452f472548ad43a -->

[PR #62](https://github.com/webdev692/Empire-emerson_frontend/pull/62) published the approved weekly catalog to all three public websites. The timetable takes effect December 7, 2026, uses America/New_York with daylight-saving changes, and has no program end date. Each class retains its stable identity and exact Eventbrite destination. All 21 title, day, start/end time, duration and Free/$10/$20 admission mappings are verified.

Reviewed head [`5aafc27601cdb5a05b08498240a442437a03bde8`](https://github.com/webdev692/Empire-emerson_frontend/commit/5aafc27601cdb5a05b08498240a442437a03bde8) passed all 15 local verification groups and 121 regression tests at 2026-12-07T00:00:10.748Z, plus all seven required GitHub jobs ([run 1](https://github.com/webdev692/Empire-emerson_frontend/actions/runs/47719276132), [run 2](https://github.com/webdev692/Empire-emerson_frontend/actions/runs/47719276139)). Final exact-head previews passed for all three sites at 2026-12-07T00:00:32.095Z. The implementation merge [`797f867382bba7bdf9d8d9b3a452f472548ad43a`](https://github.com/webdev692/Empire-emerson_frontend/commit/797f867382bba7bdf9d8d9b3a452f472548ad43a) has the identical tree `d800901c57a8084f6333c88e7ac1d56921aa320b`; the equality was verified from Git objects. Superseded candidate checks and neutral Netlify informational checks are not counted as passing required checks.

Fresh, explicitly targeted production Git builds used branch main and that exact merge. They were independently verified ready, current and published:

| Public project | Live catalog | Production deployment | Published UTC |
| --- | --- | --- | --- |
| theemerson | [Classes](https://theemerson.netlify.app/classes/) | [6b15f80775b33ef4c32ff3e4](https://app.netlify.com/projects/theemerson/deploys/6b15f80775b33ef4c32ff3e4) | 2026-12-07T00:05:01.435Z |
| emersonagency | [Classes](https://emersonagency.netlify.app/classes/) | [6b15f808642714d10f7f1203](https://app.netlify.com/projects/emersonagency/deploys/6b15f808642714d10f7f1203) | 2026-12-07T00:04:59.239Z |
| emersonprofessionaldevelopment | [Classes](https://emersonprofessionaldevelopment.netlify.app/classes/) | [6b15f809024a33c4bb3c82a5](https://app.netlify.com/projects/emersonprofessionaldevelopment/deploys/6b15f809024a33c4bb3c82a5) | 2026-12-07T00:05:08.377Z |

Production readback passed at 2026-12-07T00:05:42.128Z (December 6, 2026 at 7:05:42 PM EST). All three clean-source release manifests identify the merge. The 273 source fields agree with the approved CSV. Each live catalog has 21 unique cards, 21 exact Eventbrite destinations and 14 paid-class fee-waiver links; rendered class-page bytes match the manifest hashes. The normal registration instructions are present and the earlier schedule-mismatch warning is absent. The live home, classes, programs, terms and privacy routes returned HTTP 200, as did Agency community education.

Eventbrite reconciliation at 2026-12-06T23:53:31Z verified all 21 titles, published weekly time ranges, durations and first-ticket base admissions, plus four selectable starts per class (84 starts). Public pickers expose starts; end times were checked in the published descriptions. Additional ticket fees are distinct from base admission, and later occurrences beyond those four per class were not inspected. The existing supplemental Google Form was corrected in place; independent public readback at 2026-12-06T23:58:25.342Z verified all 21 exact choices, effective date and America/New_York. No schedule mismatches remained in this reconciliation.

Live browser review at 2026-12-07T00:07:14Z (December 6, 2026 at 7:07:14 PM EST) recorded the following observed coverage:

- Connected Chrome browser readback of all three actual /classes/ production URLs showed 21 class cards, the normal supplemental-form instructions and no page horizontal overflow. EPDG mobile at 390 by 844 showed the correct three Sunday entries and reset restored 21. No error-level console entries were observed on any site. Temporary viewport override was reset. No registration or payment was submitted.

These are targeted observations; unobserved routes, devices and assistive technologies are not claimed.

Only the three public projects were rebuilt. The protected epdg portal remains on deployment `6af0ddc0208d400c348cdccd` with team SSO required for all deploys, as confirmed by a separate read-only provider observation. No portal publication, unlock, account, permission, backend, CRM, database or private-record mutation was performed by this release. Existing supplemental-form responses and routing were preserved; no participant registration or checkout was submitted.

Restricted working evidence remains outside GitHub under `build-evidence/class-catalog-20261207/`: `production-readback-797f867382bb-2026-12-07T00-05-46-833Z.json`, `merge-equivalence.json`, `publish-head-check/public-verification.json`, `publish-head-check/public-regression.txt`, `publish-github-checks.json`, `publish-preview-verification.json`, `eventbrite-publish-recheck.json`, `form-final-independent.json`, `portal-publication-check.json`. The production readback SHA-256 is `c586b0f8219ce8efee959eb5354b4b55104e61bc3c8deb216c49f8612c2511af`. Public receipt text omits local absolute paths, account identifiers and private records. Historical rollout and journal entries remain intact.

This receipt is documentation only. Preserve `[skip netlify]` in its commit and merge messages; the sites remain on the implementation merge above. Recovery is a reviewed fix-forward source change, applicable exact-source checks and an explicitly targeted rebuild of only the affected public projects. Do not restore an earlier deployment or change the protected portal.
