# Final release audit · 28 November 2026

Tibeb Passport implements the journey from a cooperative’s signed maker story to a buyer’s wallet in English and Amharic. The app has a public verifier, QR scanner and printable hang tag, a cooperative registration console, a shop with an atomic payment and transfer, receipts and wallet holdings. The one-scarf demo uses fictional **Sample data** throughout. Devnet SOL is test money.

**This record proves who vouched for this scarf. It does not prove the physical item cannot be copied.**

**Funding follow-up, 08:39 UTC.** The live site verified the original scarf, rejected the unregistered cooperative on the lookalike, and showed the practice buyer holding a separate purchased scarf. All fourteen checks in the deployed release’s strict smoke test passed. [Registration and payment records](PROGRESS.md#transaction-links) · [Purchase receipt](https://tibeb-passport.vercel.app/receipt/25Xk85738CwDKB1Hj3ZoqbgVqpiyEZz8TVDsZ52pcf8k9GJckUKS4Nbw3hj5APKuHmtC3kM3RqYD8ssDYRVpttui)

## Earlier release audit

| Question | What the audit established |
| --- | --- |
| Can another developer run it? | An anonymous clone of the public release tag started without keys, a store or local configuration. On Node 26.13.1 and pnpm 10.34.9, the frozen install took six seconds. The README generated fresh keys, passed 150 unit tests, scanned the repository and browser bundle, and built for production. The dev server was ready in 489 ms. Seven page routes returned the expected content and nonce policy. Health reported a reachable Devnet RPC and the local JSON store. Git remained clean. [Release tag](https://github.com/Dawud-Muhammed/TibebPassport/tree/v1.0.0-hackathon) |
| Can a buyer distinguish issuers? | Two locally generated, signed SDK fixtures both passed the asset, story and signature checks. Only the approved issuer passed the registry check. Shutting down the test RPC made all four checks unknown. Reconnection restored the result. Each page view checks the current owner and repeats signature verification. [Browser comparison](QA_NETWORK.md) |
| Are registration, delivery and the commission verified on Devnet? | Live Devnet returned zero lamports for all four wallets at confirmed slot 527135504. The genuine seed, lookalike seed and rehearsal against the permanent origin each stopped at registration. No mint, purchase or delivery transaction confirmed. The signed-transaction tests checked the cooperative and treasury amounts, asset transfer, signer identities, instruction order and duplicate confirmation. [Payment evidence](QA_REPORT.md) · [Funding instructions](BLOCKERS.md#devnet-funding) |
| How was the interface checked? | Desktop and Pixel Chromium exercised scan-by-paste, QR decoding, denied camera access, proof, language changes and offline recovery. The accessibility audit checked 22 routes plus the proof drawer. The full staged passport served about 154 KB initial JavaScript gzip against a 170 KB limit. Three-run mobile Lighthouse performance medians were 89, 90 and 83 for home, shop and passport. Accessibility, best practices and SEO scored 100 throughout. Amharic copy awaits native-speaker review. [Performance](PERFORMANCE.md) · [Language review](COPY.md) |
| Does the work meet event requirements? | The official rules file still contains a placeholder. The default submission checklist identifies the MIT licence, public source, original art, exact library credits, Codex disclosure and demo script. Event dates, eligibility and submission rules remain unverified. Conventional commits preserve the history beginning November 27. [Checklist](SUBMISSION_CHECKLIST.md) · [History](https://github.com/Dawud-Muhammed/TibebPassport/commits/main/) |
| How are secret and data boundaries checked? | The gate scans Git history and the finished browser bundle. Devnet selection and the RPC genesis hash protect the signing path. Tests cover limits across workers, signed sessions, story origin, size and time limits, and read-only checkout handling. [QA and dependency review](QA_REPORT.md) |

## Demo runbook

1. Open the [scarf guide](https://tibeb-passport.vercel.app/demo). Read the scarf story and change the language with **አማ**. All maker and cooperative identities shown are **Sample data**.
2. Choose **Scan**. Point the camera at a printed hang tag or paste a passport link and select **Open passport**. Read the actual four checks. In the local checkout, the sample and lookalike links are listed in the [README](../README.md#try-it-in-2-minutes).
3. To reproduce the cooperative review, run the README’s clean setup, open the [local console](http://localhost:3000/coop), choose **Open dashboard** and start a scarf registration. Obtain consent before submitting a real maker’s story. The recorded walkthrough uses the fictional sample.
4. For a funded rehearsal, keep the app running at its configured origin. In a separate terminal run `pnpm fund`, `pnpm seed`, `pnpm seed:forged` and `pnpm demo:flow`. The last command uses a separate rehearsal item and checks the buyer’s confirmed ownership. Save the actual Explorer transaction links from the command output. The browser route is **Shop** → **Buy this scarf** → **Use demo buyer wallet** → **Confirm purchase**. Inspect the receipt and **My Passports**. [Exact clicks and narration](DEMO_SCRIPT.md)
5. Run `pnpm smoke --url https://tibeb-passport.vercel.app`. Strict release smoke requires both signed stories and confirmed Devnet accounts, including a deliberately failing registry check for the lookalike. [Live evidence](PROGRESS.md)

## Hosting

Vercel CLI 68.0.0 is authenticated as `dawud-muhammed`. The official Vercel plugin is installed for Codex at user scope. The shared OAuth MCP endpoint is configured in `~/.codex/config.toml` with confirmation on mutations. A fresh Codex session successfully called the documentation search and authenticated team-list tools. The operator linked the release workspace to the Vercel project in the `dawud4` Hobby team and Vercel verified its permanent domain. The origin, Devnet settings and generated signing secrets were configured separately for preview and production. [Project dashboard](https://vercel.com/dawud4/tibeb-passport) · [Vercel onboarding guide](https://vercel.com/get-started.md)

The first deployment returned a server error on the scarf detail, cooperative, wallet and passport routes. Authenticated Vercel logs identified a CommonJS dependency loading the ESM-only UUID 14 package. A scoped lockfile override restored the compatible CommonJS dependency for Solana web3.js. A cold-start regression reproduced the old failure and passed after the fix. The release also corrected a 1.65 Amharic stamp line height to 1.70 and kept the verification-row text fully opaque during the stamp animation.

**Hosted result at 06:32 UTC.** Both the authenticated preview and the public production domain passed health and all eleven page probes. Public tests used ordinary HTTPS requests. Readiness fetched the two metadata documents, validated their signatures and reported that both assets await Devnet registration. Strict release checks failed on the absence of an on-chain owner and canonical on-chain metadata URI. Both results are expected with zero-funded wallets. [Permanent walkthrough](https://tibeb-passport.vercel.app/demo) · [Vercel release](https://vercel.com/dawud4/tibeb-passport/DWm7ZTYMoJNY1n4ZnjSwAa9sP2KL)

| Sample data | Public story and verification | Live chain result |
| --- | --- | --- |
| Cooperative scarf | [Passport](https://tibeb-passport.vercel.app/p/79UvSYBjWr1x5SHsGwH7XwQTDZz8vsq4tFGTapK1EQbA) · [Signed metadata](https://tibeb-passport.vercel.app/api/metadata/entoto-cotton-netela) | Unverified, asset missing and no current owner |
| Unregistered issuer’s lookalike | [Passport](https://tibeb-passport.vercel.app/p/29FhPo3vAcX6GdegrqdeWhfZfb46bJFaypfAUDuKFzgw) · [Signed metadata](https://tibeb-passport.vercel.app/api/metadata/entoto-cotton-netela-lookalike) | Unverified, asset missing and no current owner |

The Vercel project is connected to the public GitHub repository with production branch `main`. The free Upstash Redis database in `iad1` is linked to preview and production. Its first readback found two signed stories, two staged items and one cooperative. The read-only catalog carries the same signed stories for installations without Redis. Funding and delivery were subsequently verified in the follow-up above. [Exact release recovery steps](BLOCKERS.md)

The annotated `v1.0.0-hackathon` tag identifies the submission pack at `bd3ea8a`. The final audit fixes are on `main`. The tag remains at its original commit. [Submission CI](https://github.com/Dawud-Muhammed/TibebPassport/actions/runs/46116054805)

The local final release gate passed 154 tests in 41 files, including the deployment-loader and staged-story regressions. Desktop and Pixel Playwright passed 36 tests, with ten funded or explicitly configured test cases skipped. A second secret scan included the actual release Redis credentials in memory and found no matches in the repository or browser bundle.

At 06:38 UTC the permanent alias served the Upstash-backed build. Public health returned `cluster: devnet`, `storeDriver: upstash` and `rpcResponds: true`. The protected preview and public production each passed all twelve readiness probes, fetched both public stories and reported the two outstanding Devnet registrations. Running strict smoke against production failed on exactly those two records. [Upstash-backed release](https://vercel.com/dawud4/tibeb-passport/7UhMa5fqGk1jMwjyPPYxd6zkFAHe) · [Public health](https://tibeb-passport.vercel.app/api/health)

At 06:38 UTC a real mobile browser submitted one registration on the permanent domain with the fictional signed story and consent. The console reached signing and recording, then returned `INSUFFICIENT_FUNDS`. No recorded event or transaction signature followed. A separate production-origin CLI rehearsal against the shared database stopped for the same reason. [Hosted mobile run](QA_NETWORK.md)

The final public browser pass covered 32 English and Amharic views at 360px. Body text met weight 500, headings 800 and controls 700. Amharic line height met 1.7, with no measured overflow or automated contrast violations. Desktop and Pixel also fetched both actual metadata documents and found no purchase action for the unrecorded scarf. [Public browser results](QA_NETWORK.md)

Pushing audit commit `ebeedb5` to GitHub automatically built and published that exact SHA to the permanent Vercel domain. Public health confirmed the Upstash-backed runtime after alias promotion. [Git-triggered deployment](https://vercel.com/dawud4/tibeb-passport/AuseZV3b7cxWNuLx7tWfmjamg1F7)

GitHub Actions passed the audit commit’s frozen install, release gate and browser suite. [Audit CI](https://github.com/Dawud-Muhammed/TibebPassport/actions/runs/46117717891)

A second anonymous clone checked out the exact audit SHA without any existing local data. Its frozen install took 8.2 seconds, all 154 tests and both secret scans passed, and seven fresh dev-server routes returned the expected content and CSP nonces. Health reported the JSON store and a responsive Devnet RPC. The clone’s lockfile and working tree stayed clean.
