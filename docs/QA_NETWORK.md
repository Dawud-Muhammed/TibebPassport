# Browser and network QA · 28 November 2026

## Hosted rehearsal

At 06:03 UTC, desktop Chromium and the Pixel 7 browser profile requested the cooperative page at the temporary Vercel URL. Both received HTTP 403 with `x-vercel-mitigated: deny`. The health endpoint, home, shop and scanner returned the same response. Registration and payment could not start at that URL. [Temporary deployment](https://instant-lute-y0sozb0.tmp.now)

## Hosted follow-up · 28 November 2026, 06:17 UTC

Both browser profiles reached the temporary deployment without credentials. Home, the judges’ walkthrough, the scanner and the shop index served the application. Health returned version 0.1.0, Devnet, the snapshot store and a responsive RPC. The metadata API returned HTTP 404 with `STORY_MISSING` for each unseeded scarf.

| Route | HTTP on both profiles | Document title |
| --- | ---: | --- |
| `/` | 200 | Tibeb Passport · Ethiopian craft passports |
| `/demo` | 200 | Judges’ walkthrough · Tibeb Passport |
| `/scan` | 200 | Scan a hang tag · Tibeb Passport |
| `/shop` | 200 | Shop · Tibeb Passport |
| `/shop/entoto-cotton-netela`, `/me`, `/coop`, `/coop/items`, `/coop/items/new` | 500 | 500: INTERNAL_SERVER_ERROR |

The five failed routes displayed Vercel’s “This page is unavailable” screen with `FUNCTION_INVOCATION_FAILED`. A buyer could reach the shop index but could not open the item or start checkout. Registration stopped before the cooperative form rendered. The walkthrough identified the missing passport records. [Hosted walkthrough](https://instant-lute-y0sozb0.tmp.now/demo)

## Permanent deployment · 28 November 2026, 06:33 UTC

Unauthenticated Chromium opened fifteen live routes in both English and Amharic at a 360px viewport. The shop detail, My Passports, console, registration page, genuine and lookalike passport pages, and invalid receipt returned HTTP 200. A missing route returned the app’s HTTP 404. Both languages showed the exact bilingual honest claim, the localized Devnet test-money badge and the sample label wherever the fictional craft appeared. Measured text weights were at least 500, headings 800 and controls at least 700. The viewport had no horizontal overflow. [Permanent walkthrough](https://tibeb-passport.vercel.app/demo)

On an emulated Pixel 7, the manual scanner opened Alem’s scarf and its proof drawer. The shop displayed “Sample preview. This scarf has no confirmed registration yet.” The purchase control was absent. At 06:33:18 UTC both live verification APIs reported a failed asset check, three unknown checks, no owner and an unverified verdict. The first permanent release used the read-only snapshot, and the cooperative registration page explained its storage requirement. No purchase or transaction signature resulted. [Scarf](https://tibeb-passport.vercel.app/p/79UvSYBjWr1x5SHsGwH7XwQTDZz8vsq4tFGTapK1EQbA) · [Lookalike](https://tibeb-passport.vercel.app/p/29FhPo3vAcX6GdegrqdeWhfZfb46bJFaypfAUDuKFzgw)

## Writable production deployment · 28 November 2026, 06:38 UTC

The permanent deployment switched to Upstash. Its health endpoint reported Devnet and a responsive RPC. In desktop Chromium and a Pixel 7 browser profile, all twelve tested routes returned HTTP 200, including the shop detail, both signed passports, the cooperative console and form, My Passports, and the invalid-receipt recovery screen. The two metadata endpoints returned HTTP 200. The judge’s scarf still had no purchase action. [Production shop](https://tibeb-passport.vercel.app/shop/entoto-cotton-netela)

At 06:38:38 UTC a Pixel 7 at 360px submitted the cooperative form once using the fictional maker Alem, the consented bilingual sample story and the sample scarf illustration. The registration stream reported signing, recording, then `INSUFFICIENT_FUNDS`. The visible form said “The cooperative wallet needs Devnet test SOL. Fund it, then retry this draft.” It returned no recorded event or transaction signature. The funded purchase and wallet-delivery steps remain unconfirmed. [Cooperative registration](https://tibeb-passport.vercel.app/coop/items/new)

In English and Amharic at 360px, the fifteen application routes and the missing-route response all passed the automated contrast check. Each kept both exact footer claims, the network badge and the expected type weights. The final release also preserves full ink contrast throughout the verification stamp animation. Chromium measured opacity 1 at the start, midpoint and end while the four-pixel movement remained visible. On the preceding release the same first frame had 0.30 opacity and the four check rows temporarily failed the contrast audit. [Public proof page](https://tibeb-passport.vercel.app/p/79UvSYBjWr1x5SHsGwH7XwQTDZz8vsq4tFGTapK1EQbA)

## Local production build

The local, read-only JSON-RPC endpoint served synthetic asset and collection accounts encoded with the Metaplex Core SDK. Each asset included its Attributes plugin. Each asset had a separately signed, fictional scarf story. The cooperative registry included the sample issuer and omitted the lookalike issuer. No fixture was published or submitted to Devnet.

| Fixture | Asset | Issuer | Story | Signature | Verdict |
| --- | --- | --- | --- | --- | --- |
| Registered cooperative | Pass | Pass | Pass | Pass | Verified |
| Unregistered lookalike | Pass | Fail | Pass | Pass | Unverified |

This exercise exposed a build-time origin in the server’s story check. A valid story served at the configured runtime origin failed the check before the fix. The same production-build setup passed all four checks after the server began reading the validated runtime setting. The same-origin and private-address checks remain active.

## Slow 4G

The browser used Chromium’s Slow 4G preset through the Chrome DevTools Protocol, with 562.5 ms of emulated latency, 180,000 bytes/second download and 84,375 bytes/second upload. The disk and memory network caches were disabled. Each row records one navigation at ordinary CPU speed against the local production server. LCP comes from the browser’s Largest Contentful Paint observer. Transfer is the sum of CDP-encoded response bytes through network idle. [Chromium’s preset definition](https://chromium.googlesource.com/devtools/devtools-frontend/+/b2cbf557e71b23f634a169ca7bc782efeb29b6a5/front_end/core/sdk/NetworkManager.ts)

| Browser | Page | Load | LCP | Transfer |
| --- | --- | ---: | ---: | ---: |
| Desktop Chromium | Home | 3,104 ms | 2,012 ms | 305,681 B |
| Desktop Chromium | Shop | 3,006 ms | 1,524 ms | 262,471 B |
| Desktop Chromium | Verified fixture passport | 3,693 ms | 1,524 ms | 317,667 B |
| Chromium, Pixel 7 | Home | 3,120 ms | 1,744 ms | 305,660 B |
| Chromium, Pixel 7 | Shop | 2,917 ms | 1,452 ms | 262,462 B |
| Chromium, Pixel 7 | Verified fixture passport | 3,581 ms | 1,508 ms | 317,700 B |

To repeat against a running build, set `PLAYWRIGHT_BASE_URL` to its origin and `RUN_NETWORK_QA=1`. Set `TIBEB_QA_VERIFIED_ADDRESS` to a confirmed sample to measure its full passport. Run `pnpm exec playwright test e2e/network.spec.ts --grep "Slow 4G" --workers=1`. The test prints the load, LCP and transfer size for both browser profiles.

## Disconnects and retries

The scanner kept a valid address on screen when the browser went offline and opened it after reconnection. In a separate run the browser stayed connected while the fixture RPC returned HTTP 503. The app changed all four checks to unknown, displayed an unavailable verdict, and returned to verified after the endpoint recovered and the visitor selected “Try again”.

A separate buyer changed the synthetic asset’s owner after the shop page opened. The actual preparation endpoint rejected the stale sale with HTTP 409 and `ALREADY_SOLD`. Refreshing the listing removed the buy action. A browser confirmation test simulated two pending responses and a reload. All three confirmation requests carried the original signature and the client sent zero new preparation requests.

Both browser profiles passed these checks, camera denial with manual fallback, simulated camera QR decoding, pasted-link validation, language persistence and the interrupted registration draft. The browser suite passed 16 functional cases. Two funded registration cases were skipped in the isolated fixture run.
