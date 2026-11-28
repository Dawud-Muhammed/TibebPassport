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
