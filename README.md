# Tibeb Passport · ጥበብ

Scan a handwoven scarf’s tag to meet its maker, see which cooperative vouched for the story, and follow its digital passport into the buyer’s Solana wallet.

The Ethiopian Tourist Trading Enterprise (ETTE) asks how to share artisans’ stories and sell their work to buyers anywhere. An online photograph leaves the buyer with a practical question: who stands behind the maker story? Tibeb lets a cooperative sign an account of one scarf and gives the buyer a public way to check that signature in English or Amharic.

**This record proves who vouched for this scarf. It does not prove the physical item cannot be copied.**

![Tibeb Passport home page with the handwoven scarf illustration and language controls](docs/screens/home-desktop.webp)

## Try it in 2 minutes

Open the [hosted judges’ walkthrough](https://instant-lute-y0sozb0.tmp.now/demo) while the temporary release is live. You can read the fictional **Sample data** story and try the scanner without a wallet. For a durable copy, use the setup below and open the [local walkthrough](http://localhost:3000/demo).

1. Select **Read the sample story** or **Open sample passport**. The Entoto cotton netela is the single sample scarf. Open a verification row’s **Proof** to inspect the evidence when a passport is available. [Sample scarf](http://localhost:3000/shop/entoto-cotton-netela)
2. Open **Scan**, paste a passport address into **Passport link or address**, and select **Open passport**. The local release workspace has a staged [sample passport](http://localhost:3000/p/J7ZwV2WoTCjjNJc4ihMN7itvM2wrNpfQcUxwVPKKHoJ9) and [lookalike passport](http://localhost:3000/p/CPvv5483EG1hUu5x1LtGE3zs338kPE9jtzdwjfFMzfbj). Both addresses are unrecorded. A fresh clone generates its own addresses. The walkthrough picks up that installation’s links when its stories have been staged. [Scanner](http://localhost:3000/scan)
3. Select **አማ** to read the page in Amharic. In a funded run, the genuine scarf passes four checks. The lookalike has a correctly signed story, but its issuer fails the registry check. If Solana is unreachable the verdict reads **unavailable**. [Three-minute demo script and shot list](docs/DEMO_SCRIPT.md)

Vercel served the public home, shop, scanner, walkthrough and healthy Devnet response on 28 November 2026 at 06:16 UTC. A follow-up browser run found HTTP 500 on the scarf detail, passport, wallet and cooperative pages. Use the local app for those steps. Strict release checks found both passport documents missing from the read-only public catalog. The temporary URL expires at 06:48 UTC that day unless claimed. A permanent domain remains outstanding. The screenshots below were captured from the running local app. [Temporary deployment](https://instant-lute-y0sozb0.tmp.now) · [Hosting and funding status](docs/BLOCKERS.md)

| Public passport · Sample data | Manual scanner on mobile | Cooperative review · Sample data |
| --- | --- | --- |
| ![Staged sample passport with the actual verification status](docs/screens/maker-passport.webp) | ![Mobile scanner with a manual address field](docs/screens/scan-mobile.webp) | ![Cooperative reviewing a scarf before recording it](docs/screens/cooperative-review.webp) |

## Local setup

Use Node.js 26 and pnpm 10.34.9. If pnpm is missing, run `npm install --global pnpm@10.34.9`. Use two terminals in the same repository.

```sh
git clone https://github.com/Dawud-Muhammed/TibebPassport.git
cd TibebPassport
pnpm install --frozen-lockfile
node -e "require('node:fs').copyFileSync('.env.example','.env.local',require('node:fs').constants.COPYFILE_EXCL)"
pnpm keys
pnpm check
pnpm dev
```

The copy command is for a fresh clone and protects any existing settings. Open [the local app](http://localhost:3000). The default origin is written into asset metadata, so use that same hostname and port during registration. The keys command prints public addresses and saves signing keys only in ignored local files. The example environment selects Devnet and the local JSON store.

With the server running, use the second terminal for a real Devnet rehearsal:

```sh
pnpm fund
pnpm seed
pnpm seed:forged
pnpm demo:flow
```

Check the balance lines from `pnpm fund`. If the faucet declines a request, follow its funding instructions for the addresses **in your clone** and retry. The seed commands register one listed scarf and an unlisted lookalike. The rehearsal uses a separate sample so it can prove delivery without selling the listed scarf. Successful commands print Solana Explorer transaction links. On 28 November the project wallets held zero test SOL and registration stopped. No registration or sale signature is confirmed. [Transaction evidence](docs/PROGRESS.md#transaction-links)

## How the passport works

```mermaid
flowchart LR
  Coop["Cooperative Console"] --> App["Next.js application"]
  Tag["Printed QR tag"] --> Public["Public passport"]
  Public --> App
  Wallet["Buyer's Devnet wallet"] <-->|"sign purchase"| App
  App <-->|"issuer registry, stories, receipts"| Store["Local JSON or Upstash Redis"]
  App <-->|"collection, asset and current owner"| Core["Metaplex Core on Solana Devnet"]
  Vercel["Vercel without Redis"] --> Catalog["Bundled read-only public catalog"]
  App --> Catalog
```

```mermaid
flowchart TD
  Operator["Tibeb verifies cooperative wallet"] --> Issuer["Registry and collection authority match"]
  Maker["Maker consents to sharing the story"] --> Coop["Cooperative signs the scarf story"]
  Coop --> Sig["Signature binds asset, story digest and maker ID"]
  Core["Live Core account"] --> Asset["Asset exists on Devnet"]
  Story["Canonical story JSON"] --> Hash["SHA-256 equals the digest on the asset"]
  Asset --> Verdict["Verified only when all four pass"]
  Issuer --> Verdict
  Hash --> Verdict
  Sig --> Verdict
  Core --> Owner["Current owner and availability"]
```

The cooperative controls a Core collection. Each asset carries the schema version, craft, maker and cooperative IDs and digest. Its URI points to a same-origin metadata document with the narrative and vouch. The verifier hashes the original JSON using RFC 8785 with only the signature-bearing vouch field omitted. The cooperative signs the message `tibeb:v1|<assetAddress>|<story_sha256>|<makerId>` with Ed25519. Checkout becomes available only while the verified cooperative still owns the listed asset.

## Who pays

Cooperatives list for free. On an in-app sale, one transaction pays the cooperative, pays Tibeb’s commission and transfers the passport. By default `TIBEB_COMMISSION_BPS=500` sets a 5% commission. At the fixed illustrative rate of ETB 15,000 per test SOL, a sample price of ETB 1,200 is 0.08 test SOL. The cooperative receives 0.076, Tibeb receives 0.004, and the buyer pays the network fee separately. **Devnet SOL is test money.**

## Verification and tests

```sh
pnpm check
pnpm exec playwright install chromium
pnpm test:e2e
```

The release gate runs lint, strict TypeScript, Vitest, a working-tree and Git-history secret scan, a production build and a browser-bundle secret scan. Playwright starts the production build automatically for its desktop and Pixel 7 profiles. If the machine already has Chromium, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable. To exercise the funded mobile checkout against the running app, set `RUN_DEVNET_TESTS=1` and `PLAYWRIGHT_BASE_URL=http://localhost:3000` in the second terminal’s environment, then run:

```sh
pnpm exec playwright test e2e/buyer.spec.ts --project=pixel --grep "register, scan"
```

The local release check passed 150 unit tests. The ordinary browser run passed 36 checks. The isolated signed-account rehearsal exercised genuine and forged verification, changed ownership and RPC failure. The full staged passport measured roughly 154 KB initial JavaScript gzip against a 170 KB budget. Default mobile Lighthouse performance medians were 89 for home, 90 for shop and 83 for the passport against a target of 95. [QA report](docs/QA_REPORT.md) · [Network measurements](docs/QA_NETWORK.md) · [Performance results](docs/PERFORMANCE.md)

## Stack, scope and next steps

Next.js App Router, React, strict TypeScript and Tailwind power the bilingual interface. Metaplex Core and Umi read and record assets. Solana Wallet Adapter handles buyer signatures on demand. Zod validates boundaries, TweetNaCl verifies signatures, jose signs sessions, and QRCode and jsQR handle tags and camera scans. The default is a local file store. Configuring both Upstash REST variables selects shared storage. Vercel without Redis reads a bundled public catalog. [Environment template](.env.example) · [Deployment instructions](docs/BLOCKERS.md#vercel-and-production-storage)

The sample maker, cooperative and story are fictional and labelled **Sample data**. A live cooperative pilot needs maker consent, registry onboarding and native-speaker review of the Amharic copy. The next release milestones are a funded Devnet sale, permanent hosting with verifiable public links, and lower mobile hydration cost. Physical fulfilment and returns are outside this demo. [Pitch](docs/PITCH.md) · [Language review](docs/COPY.md) · [Submission checklist](docs/SUBMISSION_CHECKLIST.md)

OpenAI Codex assisted with implementation, tests, documentation and local deployment tooling. The session records no verified Claude contribution. The original scarf illustration, typeface licences and third-party project credits are documented in [asset and library credits](docs/ASSETS.md). Project code is released under the [MIT License](LICENSE).
