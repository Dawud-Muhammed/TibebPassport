# Build progress

- [x] Phase 0. Orchestrator (read this first, then run everything) — `docs: add agent operating manual and phase plan`
- [x] Phase 1. Scaffold, tooling, CI, security baseline — `chore: scaffold foundation`
- [x] Phase 2. Design system, app shell, bilingual i18n — `feat: design system and shell`
- [x] Phase 3. Domain model, canonical hashing, store, seed data — `feat: domain model, store and seed`
- [x] Phase 4. Solana layer and Devnet provisioning — `feat: solana passport layer`
- [x] Phase 5. Verification engine, API, purchase flow, security — `feat: verification engine and api`
- [x] Phase 6. Public Passport page and QR scanner — `feat: passport page and scanner`
- [x] Phase 7. Cooperative Console — `feat: cooperative console`
- [x] Phase 8. Shop, purchase, My Passports — `feat: shop, purchase and my passports`
- [x] Phase 9. Deploy to Vercel (get a live URL early) — `chore: production deployment`
- [ ] Phase 10. Polish, home page, accessibility, performance — `feat: home, polish and accessibility`
- [ ] Phase 11. QA, hardening, security review — `test: qa and hardening`
- [ ] Phase 12. Submission pack — `docs: submission pack`
- [ ] Phase 13. Final staff-engineer audit and rules reconciliation — `chore: final audit`

## Evidence

- 2026-11-27 · Phase 0 · `a9b26b7` · Manual and plan committed, main pushed to the empty public repository.

- 2026-11-27 · Phase 1 · `e73d2f7` · pnpm check passed (10 unit tests); four desktop/mobile production browser checks passed. Local dev home returned 200 and health reported Devnet RPC available.

- 2026-11-27 · Phase 2 · `bce95bd` · 18 unit tests, pnpm check and 8 production browser checks passed. Dev kit rendered in both languages at 360px; production /kit returned 404.

- 2026-11-27 · Phase 3 · `4e4db46` · pnpm check passed with 42 tests. Filesystem and HTTP store contracts passed, frozen stories contain 114 English and 101 Amharic words; the 9,256-byte scarf illustration rendered in Chromium.

- 2026-11-27 · Phase 4 · `6bf2332` · pnpm check passed, including signing, retry, transaction, and network guard tests. Live Devnet reads succeeded. Seed, demo:flow and gated integration reached transaction simulation; issuer had zero lamports. No registration or sale signature confirmed. See BLOCKERS.md.

- 2026-11-27 · Phase 5 · `dd7d7e2` · 82 unit tests, 10 production browser tests and 19 local HTTP contract checks passed. The chain rejected the unfunded lookalike mint. Issuer failure is verified in tests; a live forged asset is outstanding.

- 2026-11-27 · Phase 6 · `e3b6fef` · 90 unit tests and 22 production browser checks passed on desktop/Pixel, including clipboard scan, software QR decoding, proof drawer, 360px layout and real OG PNG. Full staged sample and missing-record pages each met the 170,000-byte gzip JS budget.

- 2026-11-28 · Phase 7 · `5e36c6f` · The production Playwright report persisted across the interruption: 24 passed, two funded-Devnet cases skipped. pnpm check passed with 98 unit tests. Retry identity, upload compression, QR decoding and physical PDF dimensions passed. Confirmed issuer, buyer and forger balances are still zero on November 28, so live registration remains open.

- 2026-11-28 · Phase 8 · `6a88a58` · pnpm check passed with 117 unit tests. Desktop and Pixel ran 30 browser checks successfully, with four funded/project-gated skips. The full staged passport used 154,163 bytes gzip. Mocked signed-sale and isolated browser receipt checks passed. A separate real mobile run stopped at the unfunded cooperative; no sale signature exists.

- 2026-11-28 · Phase 9 · `4cb4cbc` · Vercel CLI 68.0.0 required browser sign-in. No deployment or production-origin assets confirmed. pnpm check passed; local snapshot mode passed readiness on five endpoints and correctly failed strict smoke on the two missing seeds. Strict smoke against locally staged documents also rejected both unrecorded assets. Catalog export and environment dry-runs were exercised. See BLOCKERS.md for publishing commands.

- 2026-11-28 · Phase 10 · `09a7e02` · 133 unit tests and pnpm check passed. Axe passed across 22 routes and the keyboard-opened proof drawer in English and 360px Amharic. The staged passport used 154,099 bytes gzip. Three-run mobile Lighthouse performance medians were 89/90/83; accessibility, best practices and SEO were 100 throughout. The Vercel temporary project reported READY, while live smoke received HTTP 403. See PERFORMANCE.md and BLOCKERS.md.

- 2026-11-28 · Phase 11 · `c7a3e1a` · pnpm check passed with 150 unit tests, including fresh signature verification on repeated views. The desktop and Pixel production suites passed 36 checks, plus separate fixture and Slow 4G runs. The public deployment returned 403 and the real Devnet rehearsal stopped at unfunded registration. See QA_REPORT.md.

- 2026-11-28 · Phase 12 · `bd3ea8a` · Published the pitch, timed demo, checklist, four actual Playwright screenshots and a 1200×630 preview. GitHub repo presentation updated; pnpm check passed with 150 tests. Hosted readiness passed; deep pages returned 500 and strict smoke found both passport documents missing. No confirmed Devnet transaction links.

- 2026-11-28 · Phase 13 · `ebeedb5` · Final audit performed. Clean public clone, 154 local tests, 36 default browser passes, 32 public bilingual views, repository and client secret scans. The permanent Git-connected Vercel deployment serves both signed stories using free Upstash and passed all 12 readiness probes. A real mobile registration stopped at INSUFFICIENT_FUNDS. Both Devnet transactions and the mobile Lighthouse 95 target remain outstanding. See FINAL_REPORT.md.

### Shopper and maker interface follow-up

On 28 November the revised site passed the local production build, 156 unit tests and both secret scans. Desktop English and 360px Amharic passed the accessibility checks. The default browser run passed 34 checks, with ten opt-in cases skipped in that run. A separate funded Pixel run on the revised build registered a local practice craft, scanned it, bought it, opened its receipt and found the passport under My Passports. A temporary connection failure during checkout recovered with the same signed payment. The local test used a separate catalog and paid 0.04 test SOL. [Mobile test payment](https://explorer.solana.com/tx/4EW8mVfzoehu984biX86eq6RAB7rnWRJRFpZ9wNTnFiVgWDVdZn5wY2aH36Wsh31gB2Gj9SdggEiSjWUBhT49PKs?cluster=devnet)

The revised local build using the public catalog also passed all fourteen strict smoke checks with the deployed site's permanent origin. Publishing these interface changes is pending the owner's Git push and deployment.

## Transaction links

Confirmed on 28 November 2026 against the permanent production origin.

- The cooperative received [0.5 test SOL](https://explorer.solana.com/tx/XijguE4XaHj5idaH7SG9r74EbfTR3z5vEeRtMTwjDqF9KoEU3wNTfddc2DufkE3J5BavPqPPrdSnayLCAaqoD4K?cluster=devnet). It funded the practice buyer, the unregistered example issuer and the treasury. [Funding transfer](https://explorer.solana.com/tx/MKePkXR9JTUs5WifsoLM35j3qsPsZAZECTTwywzraYZ91zhmozoJTfRyqU2V39EPS2VEhr32utARFoMMXHi3dMH?cluster=devnet)
- The cooperative registered the original sample scarf. The production verifier returned four passes and the cooperative as owner. [Registration](https://explorer.solana.com/tx/vSxkssXrSETpUhTfQDcBmws2bXUroLFPYkkBsiykLLQi9rQGFrWhUEKLLDpvM4e3VuVsPTfZubwYzU5nEooJver?cluster=devnet) · [Sample passport](https://tibeb-passport.vercel.app/p/79UvSYBjWr1x5SHsGwH7XwQTDZz8vsq4tFGTapK1EQbA)
- The separately registered lookalike failed the verified-cooperative check. [Registration](https://explorer.solana.com/tx/2LfnTx8vm2u5ShYbk5mEGxMxvhkRQXtDwUJZ2biEsg7cKykdeAMEfYD5wssXWaoFCHx7ZCrf6SxgYcGx5Mw7tycX?cluster=devnet) · [Lookalike passport](https://tibeb-passport.vercel.app/p/29FhPo3vAcX6GdegrqdeWhfZfb46bJFaypfAUDuKFzgw)
- A purchase of the separate practice scarf settled at 08:39 UTC. The cooperative received 0.076 test SOL and Tibeb received 0.004 test SOL. The live receipt and buyer’s holdings confirmed delivery. The original remained in the shop. [Payment and transfer](https://explorer.solana.com/tx/25Xk85738CwDKB1Hj3ZoqbgVqpiyEZz8TVDsZ52pcf8k9GJckUKS4Nbw3hj5APKuHmtC3kM3RqYD8ssDYRVpttui?cluster=devnet) · [Receipt](https://tibeb-passport.vercel.app/receipt/25Xk85738CwDKB1Hj3ZoqbgVqpiyEZz8TVDsZ52pcf8k9GJckUKS4Nbw3hj5APKuHmtC3kM3RqYD8ssDYRVpttui) · [Buyer’s passports](https://tibeb-passport.vercel.app/me?wallet=5w4CQ2osRV2ZaohCXREHEi17MAUUpxUjP55CQKjHsRmb)
- The deployed version’s strict smoke test passed all fourteen checks, including the genuine and lookalike passports. The confirmed public catalog was exported from the shared store and checked against Devnet.

## Live URLs

- 2026-11-28 · Vercel accepted a temporary accountless build at [Tibeb Passport](https://instant-lute-y0sozb0.tmp.now). The CLI reported a claim window of about 53 minutes. The first public health and demo requests returned HTTP 403 at Vercel’s edge, before the application responded. No permanent domain or production-origin Devnet URI has been confirmed.

- 2026-11-28 06:16 UTC · [Hosted walkthrough](https://instant-lute-y0sozb0.tmp.now/demo) · Public readiness passed for home, shop, scanner, demo and health. Strict smoke found HTTP 404 for both unseeded metadata documents. The temporary claim window ends at 06:48:23 UTC on November 28.

- 2026-11-28 06:32 UTC · [Permanent production site](https://tibeb-passport.vercel.app/demo) · [Vercel release](https://vercel.com/dawud4/tibeb-passport/DWm7ZTYMoJNY1n4ZnjSwAa9sP2KL) · Authenticated preview and public production readiness passed for health and 11 page routes. The signed [sample](https://tibeb-passport.vercel.app/p/79UvSYBjWr1x5SHsGwH7XwQTDZz8vsq4tFGTapK1EQbA) and [lookalike](https://tibeb-passport.vercel.app/p/29FhPo3vAcX6GdegrqdeWhfZfb46bJFaypfAUDuKFzgw) are served. Strict smoke failed only on the two missing Devnet accounts.

- 2026-11-28 · Vercel confirmed the GitHub repository and production branch main. The free Upstash Redis resource connected to preview and production. Readback of the shared database returned two signed stories, two staged items, and one issuer. The production-origin registration calls again reported insufficient Devnet test SOL.
- 2026-11-28 06:38 UTC · The [permanent production release with Redis](https://vercel.com/dawud4/tibeb-passport/7UhMa5fqGk1jMwjyPPYxd6zkFAHe) returned a healthy Devnet response with `storeDriver: upstash`. Both protected preview and unauthenticated production passed all twelve readiness probes and validated both staged public signatures. Strict checks still require the asset accounts and their owners.
- 2026-11-28 · GitHub’s push of audit commit `ebeedb5` triggered a [Vercel production deployment](https://vercel.com/dawud4/tibeb-passport/AuseZV3b7cxWNuLx7tWfmjamg1F7). Its Git SHA matched, the permanent alias switched to READY, and a public health request confirmed Upstash and a responsive Devnet RPC.
- 2026-11-28 · [GitHub Actions for the final audit](https://github.com/Dawud-Muhammed/TibebPassport/actions/runs/46117717891) completed successfully on `ebeedb5`, including the frozen install, full release gate and desktop/mobile Playwright suite.
- 2026-11-28 · A second clean public clone of audit commit `ebeedb5` passed the frozen install, 154 tests in 41 files, production build and both secret scans. Seven local pages and Devnet health returned 200. The lockfile and checkout remained clean.

## Marketplace trial and storefront redesign · 28 November 2026

The workspace includes the upload fix, responsive storefront, cooperative onboarding, product review, birr test checkout and delivery-confirmed passports. The connected trial exercised a 200 birr payment, a 10 birr commission, a 190 birr cooperative share and exactly one ledger charge after a repeated notification. The account and provider responses were simulated for that purchase. Local image and browser checks verified the exact selected cover through preview, submission and presentation. The linked Vercel project still needs the marketplace provider credentials. [Trial and setup](MARKETPLACE.md) · [Test evidence](QA_REPORT.md#marketplace-rehearsal-28-november-2026)

## Wood storefront and separate account forms · 28 November 2026

The local release includes the animated craft storefront, shared wood palette, distinct registration and sign-in forms, and a verified two-code admin setup guide. The production build passed 186 automated tests and 44 desktop and phone browser cases, with 10 environment-dependent cases skipped. Simulated code delivery verified buyer registration, returning buyer sign-in, admin two-step access and the buyer’s role restriction. The linked production environment lists the two shared-store settings and still needs the three Twilio settings and two first-admin contacts. [Admin setup](ADMIN_ACCESS.md) · [Release checks and previews](QA_REPORT.md#wood-storefront-and-account-entry--28-november-2026)

## Workshop storefront and password-only demo · 28 November 2026

The local release adds a workshop cover, an interactive jebena coffee pot and a three-chapter bilingual craft film. The new demo administrator signed in with a generated password and reached the review desk on a phone-sized screen while all Twilio settings were empty. The release passed 190 unit and integration tests, 54 desktop and phone browser cases and both secret scans. Ten opt-in browser cases were skipped. The presenter can publish this version after adding the generated credential to the production project. [Admin setup](ADMIN_ACCESS.md) · [Browser checks and previews](QA_REPORT.md#workshop-storefront-and-password-only-demo--28-november-2026)

## Fresh submission recording · 28 November 2026

At the operator’s request, the shared Production and Preview Upstash database was reset. The existing demo administrator profile was read back and compared with its pre-reset record. Exactly one user remained. Applications, sessions, audit entries and all public record groups were empty. Before the reset the database held one cooperative, two makers, six crafts, six stories and one receipt. The live health and admin login pages responded. The old metadata returned 404, the old receipt page reported an unavailable receipt, and the earlier buyer lookup returned zero passports. Historical Solana Explorer transactions remain available in the transaction log above.

The isolated local recording site also opened with the exact admin profile and zero public records. The one-minute script now opens with the original Ethiopian Tourist Trading Enterprise question and follows a newly registered scarf. [Recording script](DEMO_SCRIPT.md) · [Repeat a reset](ADMIN_ACCESS.md#find-or-reset-the-live-demo-database)
