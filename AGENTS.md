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
