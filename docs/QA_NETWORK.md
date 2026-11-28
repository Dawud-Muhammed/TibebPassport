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
