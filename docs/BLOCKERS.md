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

On November 28, Vercel CLI 68.0.0 requested browser authorization for its device login. A second account check found no active session, and GitHub listed zero deployments for this repository. At that check there was no deployment. The later temporary build is recorded below. The permanent domain, hosted Redis database and production-origin passports are still outstanding.

1. From the repository root, sign in and link the project. If Vercel prompts for a team, use the hackathon project’s own scope. In Project Settings → Domains, copy its assigned permanent HTTPS origin. Use that same origin for every release seed. The commands below use `PRODUCTION_ORIGIN` and `PREVIEW_URL` as placeholders for the actual HTTPS URLs.

   ```sh
   vercel login
   vercel link --project tibeb-passport
   vercel git connect https://github.com/Dawud-Muhammed/TibebPassport.git
   ```

2. For shared registrations and receipts, open the linked project's Storage tab, create an Upstash Redis database on the free plan, and connect it to the project. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the private release environment used by the CLI seed as well. If the integration uses KV-prefixed aliases, map its REST URL and read/write token to those two names. Without Redis, use the bundled public catalog instructions below.

3. Run `pnpm keys` locally and fund the Devnet wallets listed above. Set the chosen environment variables through the linked Vercel CLI. These commands send values on stdin and only print variable names. Omitted Upstash values preserve integration-managed settings. The preview uses the permanent origin for signed metadata, and its readiness check uses the actual preview URL. For a protected preview, set the project’s VERCEL_AUTOMATION_BYPASS_SECRET in the local shell.

   ```sh
   pnpm deploy:env --target preview --url PRODUCTION_ORIGIN
   pnpm deploy:env --target production --url PRODUCTION_ORIGIN
   vercel deploy
   pnpm smoke --url PREVIEW_URL --canonical-url PRODUCTION_ORIGIN --preview --readiness
   vercel deploy --prod
   ```

4. Set `NEXT_PUBLIC_APP_URL` to the permanent HTTPS origin and `TIBEB_DATA_DIR` to `.data/release` for the local seeding process. In a POSIX shell use `export NAME=value`. In PowerShell use `$env:NAME='value'`. Run `pnpm seed` and `pnpm seed:forged`. With Redis, the release store and the app must select the same database. With read-only hosting, leave the Upstash variables unset in the release shell, then run `pnpm catalog:export` and `pnpm catalog:check`. Commit `seed/catalog.json` after `pnpm check`, push it, and redeploy. Run `pnpm smoke --url PRODUCTION_ORIGIN` and record the two real addresses, mint signatures, sale signature and URL only after confirmation.

See the [Vercel project link](https://vercel.com/docs/cli/link), [Git connection](https://vercel.com/docs/cli/git), [environment CLI](https://vercel.com/docs/cli/env) and [Upstash integration](https://upstash.com/docs/redis/howto/vercelintegration) documentation.

The Vercel setup guide also supports a temporary deployment. The operator installed CLI 68.0.0 globally and connected the official Vercel MCP server. Its authenticated team lookup returned no accessible teams, and lookups for this repository returned HTTP 403. A permanent Git-connected project still requires CLI sign-in and a Vercel scope with project access. The CLI reported READY for an accountless deployment at [the temporary URL](https://instant-lute-y0sozb0.tmp.now), expiring November 28 at 06:48:23 UTC unless claimed. The earliest probes received HTTP 403 at the edge. At 06:16 UTC health and the four public pages passed remote readiness. Strict smoke still returned 404 for both unseeded metadata records. A subsequent browser check found HTTP 500 on the hosted scarf detail, cooperative and wallet pages. Use those screens in the local app while deployment packaging is being investigated. The private claim link is stored locally under the ignored .vercel directory. [Vercel agent setup guide](https://vercel.com/get-started.md)

### Mobile performance

The default mobile Lighthouse performance medians were 89 on home, 90 on shop and 83 on the staged passport. All other requested Lighthouse categories scored 100. Reproduce the three measurements using the production-build commands in [PERFORMANCE.md](PERFORMANCE.md). The 95 performance target remains open.
