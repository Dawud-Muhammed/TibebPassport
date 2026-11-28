# Tibeb Passport · ጥበብ

Scan a handwoven scarf’s tag to meet its maker, see which cooperative vouched for the story, and follow its digital passport into the buyer’s Solana wallet.

The Ethiopian Tourist Trading Enterprise (ETTE) asks how to share artisans’ stories and sell their work to buyers anywhere. An online photograph leaves the buyer with a practical question: who stands behind the maker story? Tibeb lets a cooperative sign an account of one scarf and gives the buyer a public way to check that signature in English or Amharic.

**This record proves who vouched for this scarf. It does not prove the physical item cannot be copied.**

![Tibeb Passport home page with the weaving-workshop cover and craft collections](docs/screens/home-desktop.webp)

[Phone view of the storefront](docs/screens/home-mobile.webp)

## Today’s demo

In VS Code, run `pnpm admin:setup` and type your email. Open the private `.keys/demo-admin.txt` file for your generated password. Start the site with `pnpm dev`, open `/admin/login` and choose **Open the review desk**. For Vercel, copy the single variable named in that file to Production, then redeploy. This demo administrator uses a password and needs no SMS service. [Admin setup](docs/ADMIN_ACCESS.md)

On the home page, open **Explore in 3D** to turn a clay coffee pot, or **Watch the film** for a short, interactive introduction to a craft passport. The shop, QR scanner, and public passports are open to guests.

## Birr marketplace trial

The new storefront includes cooperative applications, reviewed craft listings with individual photos, a multi-cooperative cart, Chapa test checkout and delivery tracking. Existing Devnet sample passports are still available. The marketplace trial needs additional provider credentials. [Try the marketplace and connect the services](docs/MARKETPLACE.md) · [Set up the first administrator](docs/ADMIN_ACCESS.md).

## Try it in 2 minutes

You can browse and read a maker’s story without an account. The maker, cooperative and scarf are **Sample data**. All purchases use free practice money.

1. Open the scarf and read who made it. The cooperative’s scarf passed all four checks. [Scarf passport](https://tibeb-passport.vercel.app/p/79UvSYBjWr1x5SHsGwH7XwQTDZz8vsq4tFGTapK1EQbA)
2. Compare the lookalike. Its story has a signature, but the group that signed it is outside Tibeb’s list of verified cooperatives. [Lookalike passport](https://tibeb-passport.vercel.app/p/29FhPo3vAcX6GdegrqdeWhfZfb46bJFaypfAUDuKFzgw)
3. To try buying, open the scarf in the shop and select **Buy this scarf**. Choose the shared practice wallet and confirm. Your receipt links to the passport and shows how the payment was shared. [Shop for the scarf](https://tibeb-passport.vercel.app/shop/entoto-cotton-netela)

The original scarf was still for sale when checked on 28 November. A second scarf was used to confirm a purchase, so you can also inspect the result without buying. [Purchase receipt](https://tibeb-passport.vercel.app/receipt/25Xk85738CwDKB1Hj3ZoqbgVqpiyEZz8TVDsZ52pcf8k9GJckUKS4Nbw3hj5APKuHmtC3kM3RqYD8ssDYRVpttui) · [Practice buyer’s passports](https://tibeb-passport.vercel.app/me?wallet=5w4CQ2osRV2ZaohCXREHEi17MAUUpxUjP55CQKjHsRmb)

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

Check the balance lines from `pnpm fund`. If the faucet declines a request, follow its funding instructions for the addresses **in your clone** and retry. The seed commands register one listed scarf and an unlisted lookalike. The rehearsal uses a separate sample so it can prove delivery without selling the listed scarf. Successful commands print Solana Explorer transaction links. On 28 November both production-origin registrations and a separate purchase were confirmed on Devnet. [Transaction evidence](docs/PROGRESS.md#transaction-links)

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

The final local release check passed 154 tests. The ordinary browser run passed 36 checks. The isolated signed-account rehearsal exercised genuine and forged verification, changed ownership and RPC failure. The full staged passport measured roughly 154 KB initial JavaScript gzip against a 170 KB budget. Default mobile Lighthouse performance medians were 89 for home, 90 for shop and 83 for the passport against a target of 95. [QA report](docs/QA_REPORT.md) · [Network measurements](docs/QA_NETWORK.md) · [Performance results](docs/PERFORMANCE.md)

## Stack, scope and next steps

Next.js App Router, React, strict TypeScript and Tailwind power the bilingual interface. Metaplex Core and Umi read and record assets. Solana Wallet Adapter handles buyer signatures on demand. Zod validates boundaries, TweetNaCl verifies signatures, jose signs sessions, and QRCode and jsQR handle tags and camera scans. The default is a local file store. Configuring both Upstash REST variables selects shared storage. Vercel without Redis reads a bundled public catalog. [Environment template](.env.example) · [Deployment instructions](docs/BLOCKERS.md#vercel-and-production-storage)

The sample maker, cooperative and story are fictional and labelled **Sample data**. A live cooperative pilot needs maker consent, registry onboarding and native-speaker review of the Amharic copy. A funded practice sale and public verification links are recorded in [the project log](docs/PROGRESS.md). The birr marketplace uses test payments, delivery confirmation and refund handling. Actual shipping, merchant settlement and native-speaker review need operator sign-off. [Pitch](docs/PITCH.md) · [Language review](docs/COPY.md) · [Submission checklist](docs/SUBMISSION_CHECKLIST.md)

OpenAI Codex assisted with implementation, tests, documentation and local deployment tooling. The session records no verified Claude contribution. The original scarf illustration, typeface licences and third-party project credits are documented in [asset and library credits](docs/ASSETS.md). Project code is released under the [MIT License](LICENSE).
