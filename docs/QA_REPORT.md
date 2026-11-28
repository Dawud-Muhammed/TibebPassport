# Release QA

Tested 28 November 2026. Live Devnet reads, fixture transactions and browser simulations are identified separately below. The four project wallets each held zero lamports at confirmed Devnet slot 527131251. The real gated CLI rehearsal reached registration and reported that the wallet needs test SOL.

## Payment and verification

The 21 focused chain, checkout and pricing tests passed. A purchase uses one legacy transaction with the buyer as fee payer. It includes two System Program transfers, a Metaplex Core transfer of the collection asset, and the sale memo. Both the buyer and cooperative sign the same message. The server reconstructs that message and checks its bytes, both signatures, the payees, amounts, execution status and current owner before storing a receipt. A failed instruction rolls back all instruction effects. Solana can still charge a network fee for a failed transaction. [Solana transactions](https://solana.com/docs/core/transactions) · [Metaplex Core transfer authority](https://www.metaplex.com/docs/smart-contracts/core/transfer) · [Core collections](https://www.metaplex.com/docs/smart-contracts/core/collections)

Exact decimal conversion rounds to the nearest lamport with halves rounded up. Tibeb’s commission rounds down, and the cooperative receives the remainder. At the demo exchange rate, ETB 1,200 converts to 0.08 test SOL, of which 0.076 goes to the cooperative and 0.004 to Tibeb. The tests cover competing owners, replay against another item or wallet, changed amounts, read-only receipts, and a lost confirmation response.

Asset ownership comes from the Core account. The verification tests independently cover the registry, canonical JSON digest, cooperative signature, missing asset and unavailable RPC. A repeat-view regression found that the five-second cache also retained the signature result. It now caches only the parsed story. Each view fetches the current bytes, recomputes the digest and runs Ed25519 verification again. The digest excludes the vouch field that contains its own signature. [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785)

## Reliability

A transport regression exercises the actual Umi client with a test transport. A transient read failure gets a bounded retry. Each HTTP call receives a six-second deadline. A write failure produces exactly one transmission. The explicit cluster and RPC genesis checks run before loading the signer. Registration retries reuse the same request and asset identity. Purchase confirmation uses the signed transaction as an idempotency key.

## Browser and release measurements

The Phase 10 production build passed 32 desktop and Pixel browser tests, with four funding/project-gated cases skipped. A separate 22-route accessibility pass included populated receipt, holdings and QR tag fixtures, an actual 500 boundary, the proof drawer, English and 360px Amharic. See [mobile performance and payload results](PERFORMANCE.md).

The combined local production browser suite passed 36 tests on desktop Chromium and Pixel 7. Ten checks were gated by funded accounts, fixture addresses or optional network measurements. The separate fixture and throttled runs below exercised those network cases.

The temporary deployment reported READY. Public readiness requests reached Vercel’s edge and received HTTP 403. Local checks below do not establish public availability, a funded mint or a completed Devnet sale.

## Security and dependency review

Thirty-three targeted checks passed across seven files. The API matrix exercised all eleven routes with ordinary boundary cases, invalid inputs and disallowed request origins. Those requests made no outbound calls. The cookie tests checked signature, expiry, rotation, HttpOnly, SameSite and HTTPS Secure flags. The metadata reader pins DNS results to the outgoing socket, validates the origin and path, refuses redirects, and stops after 65,536 bytes. The rendering review found no raw user HTML sinks.

The scanner examined 313 historical blobs across the first 11 commits and 76 client files, including 57 JavaScript files. It detected no configured secrets. The release gate now scans the newly built client assets after webpack finishes, as well as the working tree, staging area and historical blobs. Secret values are never printed.

`pnpm audit` reported four moderate advisories and zero high or critical advisories. They come through the pinned Solana web3.js 1.99.0 dependency on Jayson 4.3.0. Its browser client uses uuid.v4 without a caller-supplied buffer and native JSON parsing. This project does not use the affected streaming assembler, JSONC parser or UUID buffer APIs. No compatible updated release in those dependency lines was available. Recheck the pinned SDK and Jayson when a compatible upgrade is released. [UUID advisory](https://github.com/advisories/GHSA-w5hq-g745-h8pq) · [stream-json](https://github.com/advisories/GHSA-528h-pc64-c93x) · [JSONC parser](https://github.com/advisories/GHSA-hqr4-qq8f-hg3x) · [stream assembler](https://github.com/advisories/GHSA-mjw6-4jj6-33hc)

## Browser recovery

Sixteen functional browser tests passed across desktop and Pixel. Stopping the fixture RPC changed all four checks to unknown. Reconnecting restored verification. Both profiles handled a sold scarf and retried the original signature after a lost checkout response. The isolated runtime-origin check found and corrected a build-time origin reference. Full results include the signed lookalike, rejected duplicate purchase, offline scanner recovery, language persistence, and six measured Slow 4G navigations. [Network and browser evidence](QA_NETWORK.md)

Local rate limits now use an operating-system-backed SQLite writer lock around the existing JSON counter update. Three independent-process regression cases covered simultaneous reservations, reuse of existing counter data and recovery when a worker exits. The tests used local temporary stores. Upstash continues to reserve the per-IP and global allowances together in one Redis operation.

The final hosted audit traced the deep-route failures to the Vercel runtime loading an ESM-only UUID package through a CommonJS dependency. A scoped compatible dependency pin passed a strict-loader regression. Preview and public production checks subsequently passed all eleven pages plus health. [Final release evidence](FINAL_REPORT.md)

The final local gate passed 154 tests across 41 files, and 36 default production browser tests passed (ten gated skips). The final credential scan also included the real private Redis configuration.

## Marketplace rehearsal, 28 November 2026

The local connected purchase test uses the application’s actual stores, account permissions, paperwork review, signature verification, cart, order logic, webhook handler, ledger and holdings lookup. It simulates the external sign-in, payment and blockchain transports. One 200 birr test purchase generated a 10 birr commission and a 190 birr cooperative share. Replaying the payment notice produced one charge. After delivery confirmation the buyer held the passport. [Connected purchase test](../tests/marketplace-purchase.test.ts)

A phone-sized browser submitted separate product and work-in-progress photos in an authenticated local cooperative. The saved cover matched the exact compressed bytes displayed in the preview. A 1,150-character unbroken story, a long title and long materials text fit within 360 pixels. The independent practice-workshop browser regression verifies the same file on the review screen and in a retried submission. The published gabi record already contains the sample illustration. [Public signed record](https://tibeb-passport.vercel.app/api/metadata/craft-59c0a401-8ed1-4abf-a38e-1bb512bb1852)

A separate 360px buyer and administrator browser rehearsal exercised saving a craft, reporting a passport, receiving a moderation response, publishing a bilingual editorial on the home page, changing a test commission and denying a buyer access to administrative settings. Test identities and stores were disposable. Live payment, message delivery, release of production funds and physical shipping were outside these rehearsals.

A release server loaded both signed catalogue records from the bundled snapshot and checked live Devnet and the published origin. All 21 strict smoke probes passed. In a separate Pixel browser test, the real scarf verified and the lookalike failed its issuer check. An intermittent hosted-story connection failure observed in earlier runs motivated a single retry within the existing six-second deadline. The health probe similarly retries within three seconds.

A Chromium Pixel Slow 4G trial measured largest contentful paint of 3.38 seconds for home, 2.43 seconds for the shop and 1.48 seconds for the recorded scarf passport. Each figure comes from one local-server run with browser network throttling.

The final marketplace build passed lint, type checking, both secret scans and 183 automated tests across 50 files. The default desktop and phone browser run passed 40 tests and skipped 10 cases that require specific environment settings. A separate phone run enabled two live-network cases and passed both.

## Wood storefront and account entry · 28 November 2026

The release build passed lint, type checking, 186 automated tests and both secret scans. On a separate local release server, a browser followed the administrator sign-in link, entered email and SMS codes in order, and reached Manage roles. A second browser at 360 pixels registered a buyer, signed out, signed back in to Orders and confirmed the buyer lacked administrative controls. These trials exercised the app with temporary local storage and simulated Twilio delivery. Live code delivery requires the project's Twilio settings.

In that release, both header links were visible and Register opened the name and contact fields on both sizes.

The final desktop and phone browser suite passed 44 cases and skipped 10 environment-dependent cases. The accessibility sweep covered the English desktop and 360-pixel Amharic layouts with reduced motion enabled. It included both account pages, the review desk, the cart, the shop and the craft shelf.

## Workshop storefront and password-only demo · 28 November 2026

A 360-pixel Chromium browser opened **Admin login** from the home page, entered the credentials generated by `pnpm admin:setup`, and reached **Manage roles**. The release server used a temporary store with all three Twilio settings empty. A separate Amharic guest session measured exactly 360 pixels of content across a 360-pixel screen. The English previews show the guest header with the demo administrator enabled. [Desktop preview](screens/home-desktop.webp) · [Phone preview](screens/home-mobile.webp)

The release gate passed lint, type checking, 190 unit and integration tests in 50 files, the build and both secret scans. The workshop cover responds to scrolling and the reduced-motion setting. The pottery tests check actual picture changes after drag and keyboard input, plus a still image if 3D drawing stops. The film tests check chapter playback, the Rive mark, keyboard navigation and the transcript with animation unavailable. [Cover checks](../e2e/home.spec.ts) · [Pottery checks](../e2e/craft-exhibit.spec.ts) · [Film checks](../e2e/craft-film.spec.ts)

The final desktop and Pixel browser run passed 54 cases in 2.8 minutes. Ten opt-in live network, slow connection, and transaction or registration cases were skipped. The measured initial passport script was 153,676 bytes compressed for the address used by the budget test.
