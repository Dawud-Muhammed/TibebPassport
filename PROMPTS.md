Phase 0: Orchestrator (read this first, then run everything)

You are the lead engineer on Tibeb Passport. Work in the current directory (the TibebPassport repository root) with full autonomy: install anything needed, run any command, create files, commit and push. Never ask the user questions, never wait for confirmation, and never pause for new instructions. Decide, record the decision in docs/DECISIONS.md, and continue.

Execution contract (applies to every phase)
Run Phases 0 to 13 in order, in one continuous session. When a phase is finished, start the next one immediately. Do not summarise between phases, do not ask whether to continue, do not end your turn, and do not write a final answer until Phase 13 is complete.
Re-read before every phase. At the start of each phase, re-open (do not rely on memory): AGENTS.md, that phase's section in PROMPTS.md, docs/PROGRESS.md, docs/DECISIONS.md, docs/BLOCKERS.md and docs/HACKATHON_RULES.md. If docs/HACKATHON_RULES.md contains rules, they override everything and must be applied to the current phase. The human may paste rules into that file while you work.
Phase completion protocol. A phase is complete only when: (a) every numbered item in it is implemented and you have actually run or exercised it; (b) pnpm check is green (from Phase 1 onward); (c) docs/PROGRESS.md is updated: tick the phase, add the date, the commit hash and short evidence (command results, real transaction links, URLs); (d) the work is committed with the phase's commit message and pushed to origin main; (e) you begin the next phase.
Failure handling. If a step fails, diagnose and fix it. Try up to 3 different approaches. If you are still blocked by something outside the repository (missing credentials, faucet limits, network access), write the exact manual command or step into docs/BLOCKERS.md, make the code degrade gracefully, and continue with everything that does not depend on it. Never skip a phase. Never stop the whole run because of one blocker.
Context hygiene. Keep your own messages short (one status line per phase). State lives in files (docs/PROGRESS.md, docs/DECISIONS.md, git history), not in your memory. If your context is compacted or the session restarts, follow the Resume protocol below.
Honesty. Never tick a phase that is not truly done. Never fabricate transaction signatures, URLs, test results or screenshots. If something could not be verified, say so in docs/PROGRESS.md.
Stop condition. Stop only after Phase 13 is complete. Then write one brief final message: what is live (URLs), where the demo runbook is, and any remaining items in docs/BLOCKERS.md.
Resume protocol (use after any interruption, restart or context reset)

When you start and AGENTS.md or PROMPTS.md already exist: read AGENTS.md, docs/PROGRESS.md, docs/DECISIONS.md and docs/BLOCKERS.md; run git status and git log -10; find the first phase that is not ticked; inspect its work for partial completion; finish it fully without redoing completed work; make pnpm check pass; update docs/PROGRESS.md; commit and push; then continue through the remaining phases under the execution contract. Do not ask questions.

Phase 0 tasks
If this folder is not a git repository, run git init, set the branch to main and the remote origin to https://github.com/Dawud-Muhammed/TibebPassport.git. If the remote already has commits, pull with rebase and keep any existing README and LICENSE.
Create AGENTS.md at the repo root by copying VERBATIM the text inside the fenced block under the heading "AGENTS.md source" further down in this file (a small script is fine; the fence markers themselves must not be included). Codex reads AGENTS.md automatically in every session, so it must exist before anything else.
Create docs/PROGRESS.md containing a checklist of Phases 0 to 13 (title and commit message for each, all unticked except Phase 0 once done), plus empty sections for transaction links and live URLs. Create docs/DECISIONS.md and docs/BLOCKERS.md (each with a title and an empty log). Create docs/HACKATHON_RULES.md containing a heading and the single line "Paste the official hackathon rules below this line."
Make sure PROMPTS.md is committed with these files. Commit "docs: add agent operating manual and phase plan" and push to origin main.
Tick Phase 0 in docs/PROGRESS.md and begin Phase 1 immediately.
AGENTS.md source

Copy the content of the following fenced block verbatim into AGENTS.md.

markdown
# Tibeb Passport: operating manual for coding agents

## 1. Mission
Tibeb Passport gives Ethiopian handmade crafts a verifiable maker story. When someone buys a craft online, they scan a QR code to see who made it, read the maker's story, and check which craft cooperative vouched for it. After purchase, the buyer receives the digital passport in their Solana wallet.
Context: the Ethiopian Tourist Trading Enterprise asks how artisans' stories can be shared and their work sold to buyers anywhere. We solve one part: an online buyer cannot tell who made a craft or whether the seller's story is genuine.

## 2. Golden path (must work end to end on Solana Devnet, with ONE handwoven scarf)
1. A verified cooperative registers the scarf (maker, story, photo) in the Cooperative Console; the passport is recorded on Solana.
2. A QR code for the hang tag is generated.
3. Anyone scans the QR and lands on the public Passport page: maker, story, who vouched, and live verification checks.
4. A buyer purchases in the app with devnet test SOL. One atomic transaction pays the cooperative, pays Tibeb's commission and transfers the passport to the buyer.
5. The buyer sees the passport under My Passports.
6. A lookalike forged passport exists and FAILS verification, proving the checks are real.
Finish the golden path completely before adding anything else.

## 3. Honest claims (identical wording in UI, README and pitch)
"This record proves who vouched for this scarf. It does not prove the physical item cannot be copied."
Say "vouched for by" and "verified by". Never claim anti-counterfeiting of the physical object. All cooperative, maker and story content in the demo is fictional and labelled "Sample data" wherever it appears. Devnet SOL is test money and is labelled so.

## 4. Business model (explained in the app)
Cooperatives list for free. Tibeb takes a small commission (default 5%, env TIBEB_COMMISSION_BPS=500) only when an item sells through the app.

## 5. Trust model and data
- Roles: Cooperative (issuer), Tibeb (registry operator and treasury), Buyer, Public verifier.
- Registry: Tibeb's list of verified cooperatives (id, name, region, wallet, verified-since, verified-by).
- Passport = Metaplex Core asset inside a per-cooperative Core collection whose update authority is the cooperative wallet. Attributes plugin holds: schema_version, maker_id, cooperative_id, craft, story_sha256.
- Off-chain story document (Metaplex-compatible metadata plus a "tibeb" extension) is served at the asset URI. SHA-256 of its canonical JSON (RFC 8785) must equal story_sha256.
- Vouch: ed25519 signature by the cooperative wallet over "tibeb:v1|<assetAddress>|<story_sha256>|<makerId>", stored in the story document and re-verified on every view.
- Verification report, computed live on every passport view: asset_on_chain, issuer_verified, story_untampered, vouch_signature, plus current owner. Each check is pass, warn, fail or unknown, with a plain-language explanation. Verdict "verified" only if all four pass; "unavailable" if Solana cannot be reached (never show verified then); otherwise "unverified".
- The chain is the source of truth for ownership and availability (an item is available iff the cooperative wallet still owns the asset). The store holds only off-chain content and may be read-only in production.
- No personal data on chain: only first name, craft, region. Maker consent is required before registration.

## 6. Stack and layout
Next.js (latest stable, App Router), React, TypeScript strict, Tailwind CSS, pnpm, zod, Vitest, Playwright, Metaplex Core (mpl-core + Umi), Solana wallet adapter (buyer wallets), qrcode, tweetnacl, jose. Check every API against current official docs before use and pin exact versions. RecordStore interface with JsonFileStore (default, .data/) and UpstashRestStore (used when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set). Deploy on Vercel. All scripts must run on Windows, macOS and Linux. Folders: src/app, src/components, src/lib/{domain,solana,store,i18n,security}, scripts, seed, docs, e2e.

## 7. Design directive: this must NOT look AI-generated
- Concept: woven, not gradient. "Tibeb" (ጥበብ) means craft and wisdom. The signature element is the Tibeb Band, a geometric woven border stripe in the spirit of the tilet on Ethiopian cotton. Each passport gets a unique band derived from its story hash. The Passport page is styled like a travel-document page: perforated edge, ink stamp, and a monospaced machine-readable strip carrying the real asset address.
- Palette tokens: cotton #F4EEE2, cotton-deep #E9E0CD, ink #16140F, indigo #1E2A55, madder #B23A2B, ochre #D69A1F, leaf #2F6B4F. Green = verified, ochre = warning, madder = failed. Light theme only, by decision.
- Forbidden: purple/blue gradients, glassmorphism, glow, blobs, emoji as icons, icon-in-circle feature grids, centered gradient hero, uniform rounded-2xl soft-shadow cards, stock photos, lorem ipsum, hype words (revolutionary, seamless, empower, unlock, leverage, cutting-edge).
- Use: flat colour, 1.5px ink hairlines, occasional hard offset shadow like a printed label, asymmetric editorial layouts, large confident type, tabular numerals for prices and addresses.
- Type via next/font: Bricolage Grotesque (display), Hanken Grotesk (UI/body), JetBrains Mono (addresses), Noto Sans Ethiopic (Amharic). TEXT IS BOLD BY DESIGN: headings 800, labels/buttons/key values 700, body minimum 500, never a weight below 500. Build hierarchy with size, colour and spacing as well. Body at least 16px; Amharic line-height at least 1.7.
- Motion: short and purposeful (150-400ms); checks resolve one by one with a stamp effect; honour prefers-reduced-motion; no parallax, no confetti.
- UX: mobile-first at 360px, tap targets at least 48px, one primary action per screen, human progress steps for chain actions, actionable errors, skeletons not spinners, no jargon on primary screens (say passport, verified by, recorded on Solana; keep mint/PDA/hash behind a "Proof" drawer). English and Amharic (አማርኛ) everywhere; Amharic copy is flagged in docs/COPY.md for native-speaker review.
- Low bandwidth: images at most 150KB, first-load JS on /p/[address] at most 170KB gzip, lazy-load wallet and scanner code.
- Accessibility: WCAG 2.2 AA, visible focus, semantic landmarks, lang attributes, QR scanner always has a manual fallback.

## 8. Engineering standards
Strict TypeScript, no any, zod at every boundary, server-only secrets, small pure functions, tests for domain and verification logic, Playwright for the golden path. `pnpm check` (lint + typecheck + unit tests + secret scan + build) must pass before every commit. Conventional commits, small commits, never rewrite or backdate history. Push to origin main after each task.

## 9. Security
Devnet guard: refuse to run chain code unless SOLANA_CLUSTER=devnet. Keypairs only in env or gitignored files, never logged or committed. Rate limit and cap minting (default 3 per hour per IP, 25 per day global). Validate and size-limit all input. Verification only fetches story documents from our own origin (SSRF allowlist), with timeout and size cap. Strict CSP with nonces plus security headers. Never render user content as HTML.

## 10. Autonomy and logging
Never ask the user questions and never wait for confirmation. If something is ambiguous, choose the option most consistent with this file and record it in docs/DECISIONS.md. If something is impossible right now (faucet limits, missing credentials), implement everything else, degrade gracefully, write the exact manual command in docs/BLOCKERS.md and continue. Never claim a transaction or deployment succeeded unless confirmed; record real signatures and URLs in docs/PROGRESS.md.

## 11. Hackathon compliance
If docs/HACKATHON_RULES.md contains rules, they override everything here. Defaults: public repo, MIT licence, original code written during the event, honest git history, README with setup and test instructions, live demo URL, demo video script, Devnet transaction links, disclosure that AI coding tools were used, third-party libraries credited, no secrets in the repo, sample data labelled.

## 12. Definition of done (every phase)
pnpm check is green, docs/PROGRESS.md updated (phase ticked with date, commit hash and evidence), work committed and pushed to origin main.

## 13. Execution protocol (read at the start of every session)
The full build plan lives in PROMPTS.md (Phases 0 to 13). The agent runs it end to end in one continuous session without waiting for the human: after each phase it immediately starts the next, re-reading AGENTS.md, the phase text, docs/PROGRESS.md, docs/DECISIONS.md, docs/BLOCKERS.md and docs/HACKATHON_RULES.md before each phase. It never writes a final answer before Phase 13 is complete. If a session starts and docs/PROGRESS.md shows unfinished phases, it resumes from the first unticked phase, finishes any partial work without redoing completed work, and continues through the remaining phases.
Phase 1: Scaffold, tooling, CI, security baseline

Commit message: chore: scaffold foundation

Read AGENTS.md. Task: build the production-grade foundation. Do not ask questions; decide, log in docs/DECISIONS.md, continue.

Verify Node (current LTS, 22+) and enable pnpm via corepack. Do not require the Solana CLI or Anchor; all chain work is TypeScript scripts that run on Windows, macOS and Linux.
Create the Next.js app in the repo root: latest stable, App Router, TypeScript, src/ directory, Tailwind, ESLint, alias @/*, pnpm. Keep existing README/LICENSE; add an MIT LICENSE if none exists.
Install with exact pinned versions: zod, tweetnacl, bs58, qrcode, jose, @noble/hashes, canonicalize (RFC 8785), @metaplex-foundation/umi, @metaplex-foundation/umi-bundle-defaults, @metaplex-foundation/mpl-core, the current Solana wallet adapter packages (core, react, wallet-standard support), and @solana/web3.js only where the adapter requires it. Dev: vitest, @testing-library/react, jsdom, @playwright/test, @axe-core/playwright, prettier, prettier-plugin-tailwindcss, tsx, simple-git-hooks.
TypeScript strict plus noUncheckedIndexedAccess. ESLint rules: no-explicit-any, no-floating-promises, consistent-type-imports.
package.json scripts: dev, build, start, lint, typecheck, test, test:e2e, format, check (lint + typecheck + test + secret scan + build). Add placeholders for later scripts: keys, fund, seed, seed:forged, demo:flow, test:devnet, smoke.
src/lib/env.ts: zod-validated env split into server and public, plus a fully documented .env.example with SOLANA_CLUSTER=devnet, SOLANA_RPC_URL, NEXT_PUBLIC_APP_URL, COOP_SECRET_KEY, DEMO_BUYER_SECRET_KEY, FORGER_SECRET_KEY, TIBEB_TREASURY_PUBKEY, TIBEB_COMMISSION_BPS=500, DEMO_ETB_PER_SOL, COOP_ACCESS_CODE (optional), SESSION_SECRET, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, MINT_LIMIT_PER_HOUR, MINT_LIMIT_PER_DAY.
.gitignore: .env*, !.env.example, .data/, .keys/, *.keypair.json, test-results, playwright-report.
scripts/check-secrets.ts: fails if the working tree or staged files contain a keypair-like 64-number JSON array, a base58 string of secret-key length assigned to a SECRET variable, or any committed .env file. Wire it into pnpm check and a pre-commit git hook.
Security baseline: poweredByHeader false; security headers; strict CSP with per-request nonce via the current Next mechanism (middleware/proxy), allowing the configured Solana RPC, Google Fonts via next/font, and wallet adapter needs. Verify nothing breaks in dev and production builds.
GET /api/health returning app version, cluster, store driver, and whether the RPC responds.
GitHub Actions CI: install, check, upload Playwright report on failure.
A minimal placeholder home page, README skeleton, update docs/PROGRESS.md.
Run pnpm check and pnpm dev to confirm a clean boot, then commit "chore: scaffold foundation" and push to origin main.

Then immediately begin Phase 2.

Phase 2: Design system, app shell, bilingual i18n

Commit message: feat: design system and shell

Read AGENTS.md section 7 and implement the design system. Do not ask questions; decide, log, continue.

Tokens: define the palette, spacing, radii (mostly 0-6px; restraint), borders (1.5px ink), hard offset label shadow and type scale as CSS variables mapped into Tailwind. Load fonts via next/font with latin and ethiopic subsets and a font-display strategy. Enforce min weight 500 globally and 800 headings.
TibebBand component: deterministic SVG woven band generated from a seed (hex string). Define a typed library of tilet-inspired motifs (diamonds, zigzags, stepped triangles, cross-stitch rows) and 4 dye colours from the palette; the seed picks motifs, order and colours. Sizes: hairline divider, card edge, hang-tag border. Same seed always gives the same band. Unit-test determinism.
Components (accessible, keyboard-friendly, tested where logic exists): Button and LinkButton (primary, secondary, quiet; 48px minimum), LabelCard (printed-label card with hard shadow), Stamp (SVG ink stamp, variants verified, warning, failed, sample-data), StatusPill, Field/Input/Textarea/Select with bold labels and helper text and error text, Stepper, ProofDrawer (side sheet on desktop, bottom sheet on mobile), Toast, Skeleton, CopyField, AddressChip (shortened address with copy and Solana Explorer devnet link), NetworkBadge ("Solana Devnet · test money"), SampleDataBadge, EmptyState, ErrorState, Disclosure.
i18n without a heavy library: typed dictionaries en and am in src/lib/i18n, locale cookie plus <html lang>, getT for server components and useT for client components, LanguageToggle ("EN | አማ"), Amharic font switching and line-height. Write every string used so far in both languages and create docs/COPY.md flagging Amharic strings for native review.
App shell: header with the wordmark lockup "Tibeb Passport" plus ጥበብ and a Tibeb Band, nav (Scan, Shop, Cooperative, How it works), language toggle, NetworkBadge; footer carrying the honest-claims sentence in both languages and a Tibeb Band. Mobile nav as a bottom tab bar for Scan, Shop, Passports.
A dev-only /kit route displaying every component in both languages and all states, excluded from production builds.
Add React Testing Library smoke tests for CopyField, AddressChip, LanguageToggle and Stamp. Run pnpm check, commit "feat: design system and shell" and push.

Then immediately begin Phase 3.

Phase 3: Domain model, canonical hashing, store, seed data

Commit message: feat: domain model, store and seed

Read AGENTS.md section 5. Implement the pure domain layer. Do not ask questions; decide, log, continue.

src/lib/domain: types.ts and schemas.ts (zod) for Cooperative, Maker, CraftItem, StoryDocument, SaleReceipt, CheckResult, VerificationReport. Bilingual text is {en: string, am?: string}. Limits: story at most 1200 characters per language, names at most 80. Strip control characters and normalise whitespace on input. CheckId = asset_on_chain | issuer_verified | story_untampered | vouch_signature; CheckStatus = pass | warn | fail | unknown; verdict = verified | unverified | unavailable exactly as specified in AGENTS.md.
canonical.ts: canonicalize (RFC 8785) and sha256Hex. vouch.ts: vouchMessage(assetAddress, storySha256, makerId), signVouch, verifyVouch using tweetnacl.
StoryDocument: Metaplex-compatible metadata (name, symbol, description, image, external_url, attributes, properties) plus a "tibeb" extension holding schemaVersion, maker, cooperative, craft details, consent flag with timestamp, story in both languages, vouch {signer, signature, message}. Provide buildStoryDocument() and a pure function that computes story_sha256 over the canonical document EXCLUDING the vouch field.
src/lib/store: RecordStore interface (cooperatives, makers, items, media blobs, sale receipts, rate-limit counters, daily mint counter). Implement JsonFileStore (atomic writes plus an in-process mutex) and UpstashRestStore (fetch-based, no SDK). Select the driver from env. Write one contract test suite that runs against both drivers (the Upstash run uses a local fake REST server when no real credentials are set).
Seed data in seed/demo.ts: one cooperative "Entoto Weavers Cooperative (Sample)", one maker, one handwoven cotton netela-style scarf with a tilet border, price in ETB, materials, hours to make, and a 100-130 word story in English and Amharic. Everything is flagged as sample data. Generate a tasteful procedural SVG textile image at public/demo/scarf.svg (woven stripes plus a tilet border) and document in docs/ASSETS.md how to replace it with a real photograph. Freeze the story text: it is hash-bound.
Tests: canonicalisation vectors, hash stability, vouch sign/verify plus tamper cases, schema rejections, store contract. Run pnpm check, commit "feat: domain model, store and seed" and push.

Then immediately begin Phase 4.

Phase 4: Solana layer and Devnet provisioning

Commit message: feat: solana passport layer

Read AGENTS.md sections 5 and 9. Implement the Solana layer for Devnet. Before coding, read the current official Metaplex Core and Solana docs and match their APIs exactly. Do not ask questions; decide, log, continue.

src/lib/solana (server-only): umi.ts factory with the devnet guard, commitment "confirmed", RPC from env, and retry with exponential backoff and timeouts. keys.ts to load secrets from env. explorer.ts for Solana Explorer devnet links and the Metaplex Core explorer.
scripts/keys.ts: generate COOP, DEMO_BUYER and FORGER keypairs plus the treasury keypair into .keys/ (gitignored), write the matching env lines into .env.local automatically, and never print secrets. scripts/fund.ts: request devnet airdrops with backoff for each wallet and verify balances. If the faucet rate-limits, finish gracefully and write the exact manual faucet steps into docs/BLOCKERS.md.
registerPassport(): ensure the cooperative's Core collection exists (create it if missing, with the cooperative as update authority); generate the asset signer FIRST so its address is known; build the story document, hash it, sign the vouch with the cooperative key, persist the document; create the Core asset in the collection with the Attributes plugin (schema_version, maker_id, cooperative_id, craft, story_sha256) and the URI pointing to <APP_URL>/api/metadata/<id>; return addresses, signatures and explorer links. Make it idempotent so a retry never double-mints.
readPassportOnChain(address): fetch asset and collection, owner, update authority, attributes.
buildPurchaseTx(): one atomic transaction with the buyer as fee payer containing (a) SOL transfer to the cooperative, (b) SOL transfer of commission (TIBEB_COMMISSION_BPS) to the Tibeb treasury, (c) Core transfer from the cooperative to the buyer (cooperative co-signs server-side), (d) a Memo instruction "tibeb:sale:v1|asset|priceLamports|commissionLamports". Support a buyer wallet that signs in the browser (return the partially signed transaction) and the server-signed demo buyer. ETB to SOL uses the fixed demo rate DEMO_ETB_PER_SOL.
scripts/demo-flow.ts (pnpm demo:flow): runs the whole golden path from the command line on Devnet and prints explorer links. scripts/seed.ts (pnpm seed): registers the sample scarf for the current NEXT_PUBLIC_APP_URL and stores the cooperative in the registry.
Tests: unit tests with mocked Umi; integration tests under pnpm test:devnet gated by RUN_DEVNET_TESTS=1. Execute demo:flow for real and record the genuine transaction links in docs/PROGRESS.md. Run pnpm check, commit "feat: solana passport layer" and push.

Then immediately begin Phase 5.

Phase 5: Verification engine, API, purchase flow, security

Commit message: feat: verification engine and api

Read AGENTS.md sections 5 and 9. Implement the verification engine and server API. Do not ask questions; decide, log, continue.

verifyPassport(address): runs the four checks plus the owner lookup and returns a VerificationReport exactly per AGENTS.md. issuer_verified requires the collection update authority to equal a wallet in the registry with status verified. story_untampered recomputes the hash of the story document fetched from the asset URI. The fetch is restricted to our own origin, with a 5s timeout and a 64KB cap. vouch_signature re-verifies the ed25519 signature. If Solana is unreachable, return verdict "unavailable" and never "verified". Add a short TTL cache and plain-language explanation strings in both languages for every outcome.
API routes with zod validation and a uniform error envelope {error:{code,message}}, request IDs and structured logs that never leak stacks or secrets: GET /api/passport/[address], GET /api/metadata/[id], GET /api/media/[id], POST /api/items (register a craft), POST /api/purchase/prepare, POST /api/purchase/confirm, GET /api/me?wallet=, GET /api/qr/[address] (SVG), GET /api/health.
Access and abuse control: if COOP_ACCESS_CODE is set, the Cooperative Console requires it (signed session cookie via jose, HttpOnly, SameSite=Lax); otherwise run open demo mode with the mint caps from AGENTS.md. Add a store-backed fixed-window rate limiter, body-size limits and CORS locked to our origin.
Purchase: prepare checks that the item is listed and the cooperative still owns the asset, builds the transaction and returns the price breakdown. confirm verifies the signature on chain, checks that the new owner equals the buyer and that the payment and commission amounts match, then stores a receipt idempotently. Because ownership is the source of truth, a second buyer's transaction must fail safely.
scripts/seed-forged.ts (pnpm seed:forged): mint a lookalike passport with a near-identical story from the FORGER wallet, which is NOT in the registry. Verification must return "unverified" with issuer_verified = fail.
Tests: a verification truth table (all pass; hash mismatch; invalid signature; unregistered issuer; asset missing; RPC down), purchase edge cases (double sale, wrong amounts, replay), rate limiting, API contract tests, SSRF attempts. Run pnpm check, commit "feat: verification engine and api" and push.

Then immediately begin Phase 6.

Phase 6: Public Passport page and QR scanner

Commit message: feat: passport page and scanner

Read AGENTS.md section 7. Build the most important screen: the public Passport page, plus the scanner. Do not ask questions; decide, log, continue.

Route /p/[address], server-rendered and mobile-first, designed as a travel-document page. Use Suspense so the item and story render immediately while the verification checks stream in. Layout from top to bottom:
Verdict banner with an ink Stamp: "Vouched for by <cooperative>" (leaf), "Unverified: do not rely on this record" (madder), or "Can't reach Solana right now" (ochre, with a retry).
Item photo, title and key facts (craft, materials, hours to make, region), with the SampleDataBadge.
"Made by" maker card: name, years of practice, story with an EN/አማ switch, and a "Shared with the maker's consent" line.
"Vouched for by" cooperative card: name, region, verified since, verified by Tibeb.
"Checks" list: the four checks resolving one by one with the stamp motion, each with a plain-language result and a "Show proof" action that opens the ProofDrawer (addresses, transaction links, the stored vs recomputed hash side by side, the signature, the raw metadata link, and "Verify it yourself" steps with Explorer links).
Ownership and provenance timeline (current holder; "Sold via Tibeb" when a receipt or memo exists).
"What this proves / What it can't prove" panel using the exact honest-claims wording.
Decorative-but-real machine-readable strip with the asset address and a per-passport TibebBand derived from the story hash.
Actions: Share, Copy link, and "Buy this scarf" when the item is available (otherwise "Held by <short address>").
Dynamic Open Graph image per passport using next/og, in brand style.
Route /scan: a camera scanner with lazy-loaded code (use the BarcodeDetector API where available, otherwise a small QR decoding fallback), clear permission-denied and no-camera states, and a manual fallback to paste a link or address. Accept only our domain's passport URLs or valid asset addresses, then route to /p/<address>.
Invalid address, not-a-passport and 404 states, each actionable and bilingual.
Tests: component tests for the verified, unverified, unavailable and loading states; Playwright test on a 360px viewport scanning by manual paste; check the JS budget on /p/[address]. Run pnpm check, commit "feat: passport page and scanner" and push.

Then immediately begin Phase 7.

Phase 7: Cooperative Console

Commit message: feat: cooperative console

Read AGENTS.md. Build the Cooperative Console. Do not ask questions; decide, log, continue.

Routes: /coop (access gate if COOP_ACCESS_CODE is set, otherwise a visible "Demo mode" banner), /coop/items (dashboard: cooperative card plus an item list with status chips Draft, On Solana, Listed, Sold, and a prominent "Register a craft" action), /coop/items/new (wizard), /coop/items/[id], /coop/items/[id]/tag (print view).
Wizard in 4 steps with a Stepper and large inputs, with bilingual labels, hints and validation:
Maker: choose or add a maker (first name, practice years, region) with a REQUIRED consent checkbox: "The maker agreed to share their name and story publicly."
Craft: title, category, materials, hours to make, price in ETB, and a photo upload that is compressed client-side to at most 1200px WebP under 150KB and stored via the media store.
Story: English required, Amharic optional, character counters, writing prompts ("How did you learn this craft?"), and a live preview exactly as it will appear on the Passport page.
Review and vouch: summary plus the sentence the cooperative signs ("We confirm that <maker> made this item by hand with our cooperative."), a confirmation checkbox, then "Vouch and record on Solana".
Submission shows human progress steps ("Signing as the cooperative", "Recording on Solana", "Confirming") with real transaction links, and is idempotent so a failed step can be retried without a double mint. Draft autosave in the browser. Errors are specific and recoverable.
Success screen: link to the passport, the QR hang tag, and a "List in Tibeb shop" toggle. The hang tag is print-ready, about 50x90mm, with a TibebBand border, QR, short address and the honest-claims line, with Download SVG, Download PNG and Print (print stylesheet).
Tests: wizard validation, consent enforcement, idempotent retry, hang-tag render snapshot, and a Playwright path from empty form to registered passport on Devnet (gated by RUN_DEVNET_TESTS=1). Run pnpm check, commit "feat: cooperative console" and push.

Then immediately begin Phase 8.

Phase 8: Shop, purchase, My Passports

Commit message: feat: shop, purchase and my passports

Read AGENTS.md. Build the buyer side. Do not ask questions; decide, log, continue.

/shop lists listed items; /shop/[id] shows the item with a compact verification summary ("Vouched for by <cooperative>") and a link to the full passport.
Purchase drawer: choose a wallet via the lazy-loaded wallet adapter (any wallet-standard wallet such as Phantom, Solflare or Backpack) or "Use demo buyer wallet" (server-signed, zero setup). Show the price in ETB with the devnet test-SOL equivalent, a clear breakdown ("Cooperative receives 95% / Tibeb commission 5%, charged only when an item sells here"), and a plain explanation that the passport moves to the buyer in the same transaction.
Progress steps: Reserving, Waiting for your wallet, Sending, Confirming, Passport delivered. Handle rejected signature, insufficient funds (link to the devnet faucet), already sold, RPC down and network switch (must be Devnet) with specific recovery actions.
Success screen "Your digital passport": stamp animation (respect reduced motion), passport link, receipt link and Explorer links. Add /receipt/[signature] showing the price split and transaction details.
/me: shows the connected wallet's passports or accepts a pasted address, using the SDK's owner-based asset fetch (fall back to receipts), each with its verification status. Empty state is friendly and points to the shop.
Keep wallet code out of every other route's bundle. Re-check the /p/[address] JS budget.
Tests: purchase edge cases, a price breakdown unit test, and a Playwright golden path (mobile viewport) using the demo buyer wallet (gated by RUN_DEVNET_TESTS=1). Run pnpm check, commit "feat: shop, purchase and my passports" and push.

Then immediately begin Phase 9.

Phase 9: Deploy to Vercel (get a live URL early)

Commit message: chore: production deployment

Read AGENTS.md. Deploy to production on Vercel. Do not ask questions; decide, log, continue.

Use the Vercel CLI if available and authenticated; otherwise install it and attempt login. If authentication is impossible, write the exact manual steps into docs/BLOCKERS.md and prepare everything else.
Link the project to https://github.com/Dawud-Muhammed/TibebPassport for automatic deploys. Choose a stable production domain and set NEXT_PUBLIC_APP_URL to it, because on-chain URIs embed that origin.
Set all environment variables with the CLI without echoing secrets, using the generated Devnet keypairs. For a writable production store, provision Upstash Redis through the Vercel integration if possible, and set the UPSTASH vars. If that is not possible, document it as a blocker; the golden path on the seeded sample scarf must still work because the chain is the source of truth for ownership and availability.
Deploy a preview, run the smoke tests, then deploy to production.
Add scripts/smoke.ts (pnpm smoke --url <url>): checks /api/health, /, /shop, /scan, /p/<sample address>, the metadata endpoint, security headers, and that verification returns "verified" for the sample passport and "unverified" for the forged one.
Run pnpm seed and pnpm seed:forged against the PRODUCTION origin so the on-chain URIs point to the live site. Record the real asset addresses, transaction links and live URLs in docs/PROGRESS.md and in the README.
Add a /demo judges' page: a 5-step walkthrough with buttons (open the sample passport, open the forged passport, scan, buy with the demo wallet, view My Passports) and a "Register another sample scarf" action that respects the mint caps.
Run pnpm check, commit "chore: production deployment" and push.

Then immediately begin Phase 10.

Phase 10: Polish, home page, accessibility, performance

Commit message: feat: home, polish and accessibility

Read AGENTS.md section 7. Make the product feel handcrafted and finished. Do not ask questions; decide, log, continue. Never change the frozen seed story text, since it is bound to the on-chain hash.

Home page: an asymmetric editorial layout (no centered gradient hero). A large specimen of the sample passport on the right, a bold headline on the left ("Know who made it." with Amharic alongside), three actions (Scan a tag, Browse the shop, For cooperatives), then "How it works" as three numbered steps with real UI fragments rather than icons, the proves / can't-prove panel, the business model in one plain paragraph ("Free for cooperatives. A small commission only when an item sells here."), and the footer.
Pages: /how-it-works and /about (honest claims, sample-data disclosure, roadmap). Roadmap items are clearly future work: tamper-evident physical tags, mobile money payments, cooperative onboarding with field verification.
Motion pass: stamp-in on verification, sequential check resolve, drawer transitions, skeletons; all respect prefers-reduced-motion.
Craft details: favicon and app icons generated from the Tibeb Band, web manifest, branded 404 and 500, print styles, focus rings, selection colour, scrollbar styling, empty and error states everywhere.
Copy audit: remove any hype words or generic phrasing, keep the voice plain and specific, confirm every string exists in English and Amharic, and update docs/COPY.md.
Anti-slop audit: run through the Forbidden list in AGENTS.md section 7 against every screen and fix violations. Confirm bold type rules (no weight below 500 anywhere).
Performance and accessibility: Lighthouse mobile at least 95 for performance, accessibility, best practices and SEO on /, /shop and /p/<sample>; axe checks in Playwright on every route; fix contrast, labels and keyboard traps; verify 360px layouts; confirm the JS and image budgets.
Run pnpm check, commit "feat: home, polish and accessibility" and push. Redeploy to production and re-run pnpm smoke against the live URL.

Then immediately begin Phase 11.

Phase 11: QA, hardening, security review

Commit message: test: qa and hardening

Read AGENTS.md. Act as an adversarial QA engineer and security reviewer, then fix everything you find. Do not ask questions; decide, log, continue.

Playwright suites on Pixel 7 and desktop Chrome: the full golden path against the production URL; scan by paste; forged passport failure state; verification "unavailable" (simulate RPC failure); language switch persistence; double-purchase attempt; wizard validation; offline and slow-network behaviour (throttle to Slow 4G and record load times).
Security review with tests: secrets absent from the entire git history and from client bundles; CSP and headers; rate limits and mint caps; SSRF on metadata fetch (private IPs, redirects, oversized bodies); input fuzzing on every API route; session cookie flags; the devnet guard cannot be bypassed; no user content rendered as HTML; dependency audit (pnpm audit) with fixes or documented exceptions.
Chain correctness review: compare the transaction construction against the current Metaplex Core and Solana docs; confirm the atomic purchase cannot be partially executed; confirm the commission maths with rounding rules and tests.
Reliability: RPC retry and timeout behaviour, idempotency of register and purchase, graceful degradation when the store is read-only.
Fix all findings, add regression tests, and write docs/QA_REPORT.md listing what was tested, what was found and what was fixed, with real results only. Run pnpm check, commit "test: qa and hardening" and push.

Then immediately begin Phase 12.

Phase 12: Submission pack

Commit message: docs: submission pack

Read AGENTS.md sections 3, 11 and 12. Produce the hackathon submission materials. Do not ask questions; decide, log, continue.

README.md: one-sentence pitch; the problem (the ETTE panel question); the solution; the honest-claims sentence verbatim; a Mermaid architecture diagram and trust-model diagram; screenshots generated by Playwright into docs/screens; a "Try it in 2 minutes" section with live URLs, the sample passport and the forged passport; real Devnet transaction links; local setup (env, keys, fund, seed, dev); how to run tests; tech stack; business model; limitations and roadmap; a disclosure that AI coding tools (OpenAI Codex, Claude) were used; third-party credits; the licence.
docs/DEMO_SCRIPT.md: a 3-minute script with timings, exact clicks and spoken lines, including a short Amharic line for the opening, and the proves / can't-prove moment. Add a video shot list and a fallback plan if Devnet or the RPC is slow (pre-recorded transaction links and pnpm demo:flow output).
docs/PITCH.md: problem, solution, why Solana, who pays and how Tibeb earns (free listing, small commission on sale), the ETTE and cooperative opportunity, what's real in the demo vs future work, and the honest limits.
docs/SUBMISSION_CHECKLIST.md: every requirement from docs/HACKATHON_RULES.md if present, otherwise the default checklist in AGENTS.md section 11, each item marked done with evidence (link or file path).
Repo presentation: set the repo description, homepage URL and topics with gh if available, create a social preview image from the brand, and tag v1.0.0-hackathon.
Run pnpm check, commit "docs: submission pack" and push.

Then immediately begin Phase 13.

Phase 13: Final staff-engineer audit and rules reconciliation

Commit message: chore: final audit

Read AGENTS.md and docs/HACKATHON_RULES.md. Perform the final audit as a staff engineer. Do not ask questions; decide, log, continue.

If docs/HACKATHON_RULES.md contains rules, reconcile the whole project against them line by line (tracks, eligibility, submission format, demo requirements, code-origin rules, AI-use rules, deadlines), fix every gap, and update docs/SUBMISSION_CHECKLIST.md with evidence.
Prove a clean-clone experience: clone the public repo into a temp folder, follow the README exactly, and run pnpm install, pnpm check and pnpm dev. Fix any README or setup gap.
Verify the live production deployment with pnpm smoke, then manually exercise the golden path with real Devnet transactions. Record the real signatures and URLs in docs/PROGRESS.md.
Audit against the AGENTS.md acceptance points: golden path complete, honest claims wording consistent everywhere, sample data labelled, devnet labels present, bold type rules, forbidden design patterns absent, English and Amharic complete, performance and accessibility budgets met, no secrets in history, CI green.
Review the git history for clarity and honesty. Do not rewrite or backdate it.
Write docs/FINAL_REPORT.md: what was built, what is verified with evidence, known limitations, and the exact demo runbook. Commit "chore: final audit" and push.
Tick Phase 13 in docs/PROGRESS.md. Only now, write the single brief final message described in the Phase 0 execution contract (item 7).