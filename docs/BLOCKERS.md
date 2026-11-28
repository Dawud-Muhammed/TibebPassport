# Blockers

## Log

### Devnet funding

Funding and registration were confirmed on 28 November 2026. The cooperative received **0.5 test SOL**. Both example scarves are recorded. A purchase of a separate scarf transferred its passport to the practice buyer. The original scarf remained available. [Registration and payment records](PROGRESS.md#transaction-links) · [Purchase receipt](https://tibeb-passport.vercel.app/receipt/25Xk85738CwDKB1Hj3ZoqbgVqpiyEZz8TVDsZ52pcf8k9GJckUKS4Nbw3hj5APKuHmtC3kM3RqYD8ssDYRVpttui)

### Vercel and production storage

The workspace is linked to the Vercel Hobby project `dawud4/tibeb-passport`. Its verified permanent origin is [tibeb-passport.vercel.app](https://tibeb-passport.vercel.app). The official global CLI, Codex plugin and OAuth MCP connection are installed. Preview and production each include the stable origin, Devnet configuration, signing keys and shared storage. Signing and session keys are stored as sensitive variables.

**Git and storage.** Vercel confirmed the GitHub integration for `Dawud-Muhammed/TibebPassport`, production branch `main`. The free Upstash Redis resource named `tibeb-passport` was provisioned in `iad1` and connected to preview and production. Both environments have the canonical Upstash REST variables and the integration-managed variables. The shared database contained both signed stories, two staged items and the sample issuer after seeding. The read-only public snapshot remains available for deployments without Redis. [Vercel dashboard](https://vercel.com/dawud4/tibeb-passport)

**Funded release.** Use the generated Devnet wallets and permanent origin for subsequent releases. Set `NEXT_PUBLIC_APP_URL=https://tibeb-passport.vercel.app` and `TIBEB_DATA_DIR=.data/release` in the release shell. POSIX shells use `export NAME=value`, and PowerShell uses `$env:NAME='value'`. The local setup in the README keeps its own origin and store. For the shared database, load its private REST variables together with the release origin. This workspace has a mode-0600 `.vercel/release.env` containing only those three release settings. Both production-origin seed registrations confirmed on November 28. A portable replay from this workspace follows.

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

The organizer’s rules have not been supplied. Add them to [HACKATHON_RULES.md](HACKATHON_RULES.md) and reconcile the eligibility window, track, video format and deadline against the [submission checklist](SUBMISSION_CHECKLIST.md). The three-minute script and screenshots are ready. The practice sale has a public receipt. An Amharic-speaking cooperative reviewer can use the [copy review notes](COPY.md) before a field pilot.
