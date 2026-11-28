# Blockers

## Log

<!-- tibeb-devnet-funding -->
### Devnet funding

Open [Solana's faucet](https://faucet.solana.com/), choose Devnet, paste each address below, select an available amount and confirm. If prompted, sign in to the faucet. Once the transfers confirm, run `pnpm fund`, `pnpm seed` and `pnpm demo:flow`.

- Cooperative · `GmqV8nTuV18UCitE7sNS7Up1ehCwyC9t4JWr99zzaLcU` · at least 0.1 test SOL. The Devnet faucet did not confirm the request.
- Demo buyer · `5w4CQ2osRV2ZaohCXREHEi17MAUUpxUjP55CQKjHsRmb` · at least 0.25 test SOL. The Devnet faucet did not confirm the request.
- Forger · `FGQtbt3kfWF8QHkGicDMV1Fibbipx7c56b5AgwyQjpzN` · at least 0.1 test SOL. The Devnet faucet did not confirm the request.
- Treasury · `4njpmaWiS3Gvf1FxJ82CrLdye1XLVZKyMF4AxaTpVeu7` · at least 0.01 test SOL. The Devnet faucet did not confirm the request.
<!-- /tibeb-devnet-funding -->

The public Devnet endpoint has retired RPC airdrops. The official web faucet directs agents to its programmatic alternatives. The recommended proof-of-work client first requests an ordinary RPC airdrop when its payer lacks 5,000 lamports. All four project wallets started at zero. A human faucet claim or a funded Devnet fee payer is needed. [Solana faucet guide](https://solana.com/developers/cookbook/development/airdrops-and-faucets) · [Proof-of-work client source](https://github.com/jarry-xiao/proof-of-work-faucet/blob/1efbcbf87497ed6d75a9bda373766ab11c5b4501/cli/src/main.rs#L270)

The lookalike registration also needs Devnet test SOL. After funding, run `pnpm seed:forged` against the same origin as the running app. The command checks the live issuer failure before printing the link.

The mobile checkout rehearsal on November 28 stopped at the registration step with “The cooperative wallet needs Devnet test SOL.” After funding, keep the app and its metadata endpoint running at the configured origin, then run the real buyer test. The test registers its own scarf and keeps the original listing available.

```sh
RUN_DEVNET_TESTS=1 PLAYWRIGHT_BASE_URL=http://localhost:3000 pnpm exec playwright test e2e/buyer.spec.ts --project=pixel --grep "register, scan"
```

PowerShell users can set each variable with `$env:NAME='value'` before the same pnpm command.

### Vercel and production storage

The workspace is linked to the Vercel Hobby project `dawud4/tibeb-passport`. Its verified permanent origin is [tibeb-passport.vercel.app](https://tibeb-passport.vercel.app). The official global CLI, Codex plugin and OAuth MCP connection are installed. Preview and production each include the stable origin, Devnet configuration, signing keys and shared storage. Signing and session keys are stored as sensitive variables.

**Git and storage.** Vercel confirmed the GitHub integration for `Dawud-Muhammed/TibebPassport`, production branch `main`. The free Upstash Redis resource named `tibeb-passport` was provisioned in `iad1` and connected to preview and production. Both environments have the canonical Upstash REST variables and the integration-managed variables. The shared database contained both signed stories, two staged items and the sample issuer after seeding. The read-only public snapshot remains available for deployments without Redis. [Vercel dashboard](https://vercel.com/dawud4/tibeb-passport)

**Funded release.** Use the generated Devnet wallets and permanent origin for subsequent releases. Set `NEXT_PUBLIC_APP_URL=https://tibeb-passport.vercel.app` and `TIBEB_DATA_DIR=.data/release` in the release shell. POSIX shells use `export NAME=value`, and PowerShell uses `$env:NAME='value'`. The local setup in the README keeps its own origin and store. For the shared database, load its private REST variables together with the release origin. This workspace has a mode-0600 `.vercel/release.env` containing only those three release settings. The November 28 production-origin seed calls staged both signed stories and stopped at the unfunded registration. A portable replay from this workspace follows.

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

The organizer’s rules have not been supplied. Add them to [HACKATHON_RULES.md](HACKATHON_RULES.md) and reconcile the eligibility window, track, video format and deadline against the [submission checklist](SUBMISSION_CHECKLIST.md). The three-minute script and screenshots are ready. A recording of a confirmed sale requires funded Devnet registrations. An Amharic-speaking cooperative reviewer can use the [copy review notes](COPY.md) before a field pilot.
