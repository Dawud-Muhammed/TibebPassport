# Blockers

## Log

### Devnet funding

Funding and registration were confirmed on 28 November 2026. The cooperative received **0.5 test SOL**. Both samples were recorded on Solana, and a separate scarf’s passport transferred to the practice buyer. The receipt recorded 0.076 test SOL for the cooperative and 0.004 for Tibeb. These figures describe the earlier rehearsal. [Historical registration and payment records](PROGRESS.md#transaction-links)

### Fresh recording after the production reset

On 28 November 2026 the operator cleared the production app records from Upstash and kept admin access. The earlier story documents, item registrations and saved receipts were cleared from the database. The Solana signatures and the committed catalogue still document the earlier rehearsal. The built-in sample story remains visible in the storefront. For a fresh recording, start in **For makers → Try the practice workshop**, add a maker, create a passport and use its new tag. [One-minute demo script](DEMO_SCRIPT.md) · [Historical catalogue](../seed/catalog.json)

### Vercel and production storage

The workspace is linked to the Vercel Hobby project `dawud4/tibeb-passport`. Its verified permanent origin is [tibeb-passport.vercel.app](https://tibeb-passport.vercel.app). The official global CLI, Codex plugin and OAuth MCP connection are installed. Preview and production each include the stable origin, Devnet configuration, signing keys and shared storage. Signing and session keys are stored as sensitive variables.

**Git and storage.** Vercel confirmed the GitHub integration for `Dawud-Muhammed/TibebPassport`, production branch `main`. The free Upstash Redis resource named `tibeb-passport` was provisioned in `iad1` and connected to preview and production. Both environments have the canonical Upstash REST variables and the integration-managed variables. The shared database contained both signed stories, two staged items and the sample issuer after seeding. The read-only public snapshot remains available for deployments without Redis. [Vercel dashboard](https://vercel.com/dawud4/tibeb-passport)

**Historical seeded release.** The commands below repopulate the sample records when replaying the seeded release. The fresh recording uses the workshop steps above. Use the generated Devnet wallets and permanent origin for the seeded release. Set `NEXT_PUBLIC_APP_URL=https://tibeb-passport.vercel.app` and `TIBEB_DATA_DIR=.data/release` in the release shell. POSIX shells use `export NAME=value`, and PowerShell uses `$env:NAME='value'`. The local setup in the README keeps its own origin and store. For the shared database, load its private REST variables together with the release origin. This workspace has a mode-0600 `.vercel/release.env` containing only those three release settings. Both production-origin seed registrations confirmed on November 28. A portable replay from this workspace follows.

```sh
pnpm fund
node --env-file=.env.local --env-file=.vercel/release.env --conditions=react-server --import tsx scripts/seed.ts
node --env-file=.env.local --env-file=.vercel/release.env --conditions=react-server --import tsx scripts/seed-forged.ts
node --env-file=.env.local --env-file=.vercel/release.env --conditions=react-server --import tsx scripts/demo-flow.ts
```

With the read-only fallback, run `pnpm catalog:export` and `pnpm catalog:check` after both registrations confirm. The explicit `pnpm catalog:stage` command packages the signed sample stories before funding and omits ownership, confirmed asset fields and checkout eligibility. Commit the updated public catalog after `pnpm check` and redeploy. The strict smoke command must pass before publishing confirmed asset and sale claims.

```sh
pnpm deploy:env --target preview --url https://tibeb-passport.vercel.app
pnpm deploy:env --target production --url https://tibeb-passport.vercel.app
vercel deploy --yes
vercel deploy --prod --yes
pnpm smoke --url https://tibeb-passport.vercel.app
```

### Mobile performance

The default mobile Lighthouse performance medians were 89 on home, 90 on shop and 83 on the staged passport. All other requested Lighthouse categories scored 100. Reproduce the three measurements using the production-build commands in [PERFORMANCE.md](PERFORMANCE.md). The 95 performance target remains open.

### Submission evidence

The organizer’s rules have not been supplied. Add them to [HACKATHON_RULES.md](HACKATHON_RULES.md) and reconcile the eligibility window, track, video format and deadline against the [submission checklist](SUBMISSION_CHECKLIST.md). The one-minute and three-minute scripts and the earlier screenshots are ready. The earlier practice sale has a public Solana transaction. [Recording script](DEMO_SCRIPT.md) · [Historical payment evidence](PROGRESS.md#transaction-links) An Amharic-speaking cooperative reviewer can use the [copy review notes](COPY.md) before a field pilot.

### Birr marketplace trial

On 28 November 2026 the linked Vercel production variable list and local environment had no Chapa test checkout key, webhook secret, cooperative test subaccount map, Twilio Verify credentials, private-document encryption key or buyer custody key. Provider requests and delivery of real messages require the operator’s accounts. Test-mode payment verification, refunds and notifications can be exercised with simulated provider responses locally. For a hosted trial, configure the providers and back up the private keys before creating accounts. [Marketplace setup](MARKETPLACE.md#connect-the-providers)

The current network is Solana Devnet. Real bank settlement, international courier bookings, tax compliance, export approval and independent native-language review have not been verified. Actual operation needs a merchant agreement, carrier arrangements and review of data handling and invoices. A marketplace test receipt is not proof of a bank payout or a booking.

For the wood storefront update, a fresh Production environment listing on 28 November 2026 included both Upstash REST settings. It showed none of the three Twilio Verify settings or the two first-administrator contacts. The signed-out account pages display the forms and explain when code delivery is unavailable. To enable production sign-in, follow [Set up administrator sign-in](ADMIN_ACCESS.md).

Today’s presenter can use the password-based Devnet administrator. It needs the private setting generated by `pnpm admin:setup` and the existing hosted database. It does not require Twilio. To configure it locally or on Vercel, use the [short demo instructions](ADMIN_ACCESS.md). Customer code delivery remains a separate integration.
