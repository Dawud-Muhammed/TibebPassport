# Decisions

## Log

- 2026-11-27. The root plan was named `prompts,md` and its manual was delimited by a standalone “markdown” line and the Phase 1 heading. Preserved the original and committed its byte-identical canonical copy. Initialized a repository inside this project to leave the unrelated parent repository untouched.
- Record each phase commit's actual hash in the next progress update because Git cannot embed a commit's own hash in its contents.
- 2026-11-27. Use the requested Vercel deployment target, Next.js App Router, and Node 26 LTS. Browser tests can run with Playwright's Chromium or a system Chromium selected by PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH. The app boots without signing keys so public pages stay available.
- 2026-11-27. The signature covers the digest of the entire original metadata object with only `tibeb.vouch` omitted. Store fixed story digests in tests to detect accidental narrative edits. Bind the sample registry entry to the generated cooperative wallet at seed time.
- 2026-11-27. Use Umi and Metaplex Core directly. Keep a separate, idempotent rehearsal ID so the CLI can demonstrate delivery without selling the judges' listed scarf. A new origin gets a distinct asset and separate store. The configured RPC must report the Devnet genesis hash. [Metaplex Core assets](https://www.metaplex.com/docs/smart-contracts/core/create-asset) · [Solana atomic transactions](https://solana.com/docs/core/transactions).
- 2026-11-27. Use Next's supported webpack mode for dev and production. The default Turbopack resolver failed to load the installed Umi default bundle on this checkout. Keep wallet and signing dependencies server-side, except the lazily requested buyer wallet adapter.
- 2026-11-27. Disable automatic prefetch on global navigation. On the passport screen, Chromium kept five unrelated navigation requests outstanding well after the document was readable. Navigation remains available on demand.
- 2026-11-27. The wizard requests a newline-delimited JSON progress stream. The issuer reports when it signs the vouch, records the asset and checks the resulting account. JSON clients can still use the original single-response endpoint. A lost connection can be retried with the same draft ID.
- 2026-11-28. The shop shows the frozen scarf as a labelled preview when the catalog has no listings. Checkout requires a recorded asset, all four verification checks, a matching collection and a current cooperative owner. The mobile buyer test registers its own scarf so repeat runs do not sell the judges’ sample.
