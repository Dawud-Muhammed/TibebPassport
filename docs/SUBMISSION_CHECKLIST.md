# Submission checklist

Reviewed November 28, 2026. The official rules file contains a placeholder, so this checklist applies the repository’s default hackathon requirements. Event dates, eligibility, submission format and deadline still require an organizer’s rules. [Rules file](HACKATHON_RULES.md) · [Default requirements, §11](../AGENTS.md)

| Default requirement | Status | Evidence |
| --- | --- | --- |
| Public repository | Done | GitHub reported `PUBLIC` for [Dawud-Muhammed/TibebPassport](https://github.com/Dawud-Muhammed/TibebPassport). |
| MIT license | Done | The repository includes the [MIT license](../LICENSE). The font licenses accompany their files. [Font directory](../src/app/fonts/) |
| Original work created during the event | Eligibility unverified | The project’s dated development history begins November 27, 2026. The scarf illustration and frozen sample story are documented. Comparing those dates with the event window requires the missing rules. [First commit](https://github.com/Dawud-Muhammed/TibebPassport/commit/a9b26b7) · [Illustration provenance](ASSETS.md) · [Sample story](../seed/demo.ts) |
| Honest Git history | Done | The initial manual, scaffold and later work have distinct dated conventional commits. The phase log records tests, blockers and actual commit identifiers. [Commit history](https://github.com/Dawud-Muhammed/TibebPassport/commits/main/) · [Progress](PROGRESS.md) |
| README with setup and tests | Done | The [README](../README.md) and [package scripts](../package.json) identify local setup, Devnet initialization and the release checks. [QA report](QA_REPORT.md) |
| Live demo URL | Public site verified. Funded sale outstanding. | The Vercel project connects to GitHub `main` and has a permanent [judges’ walkthrough](https://tibeb-passport.vercel.app/demo). Its free Upstash database and the read-only fallback both contain the [signed scarf story](https://tibeb-passport.vercel.app/p/79UvSYBjWr1x5SHsGwH7XwQTDZz8vsq4tFGTapK1EQbA) and the [signed lookalike](https://tibeb-passport.vercel.app/p/29FhPo3vAcX6GdegrqdeWhfZfb46bJFaypfAUDuKFzgw). Both are staged, with no Devnet registrations or current owners. [Catalog](../seed/catalog.json) · [Release checks](PROGRESS.md) |
| Demo video script | Done | The [three-minute script](DEMO_SCRIPT.md) has exact clicks, spoken lines and alternatives for confirmed footage or the staged walkthrough and local fallback. **A recorded or published video is outstanding.** |
| Devnet transaction links | Outstanding | The four demo wallets held zero lamports at the last confirmed check. No confirmed genuine mint, lookalike mint or purchase is available to link. The real gated rehearsal stopped during registration. [Devnet QA](QA_REPORT.md) · [Funding and replay instructions](BLOCKERS.md) |
| Disclosure of AI coding tools | Done | OpenAI Codex assisted implementation, testing and documentation. The phase brief also names Claude. The checked-in record does not independently establish a Claude contribution. [Project README](../README.md) · [Phase brief](../PROMPTS.md) |
| Third-party libraries credited | Done | The [README](../README.md), [exact dependencies](../package.json) and [type and illustration credits](ASSETS.md) identify the libraries, tooling and fonts. |
| Secrets absent from the repository | Checked | The release gate scanned the worktree, staging area, Git history and built browser files. No configured secrets were detected. Signing keys and private environment files are ignored. [Scan implementation](../scripts/check-secrets.ts) · [Scan results](QA_REPORT.md) · [Ignore rules](../.gitignore) |
| Sample data labelled | Done | The fictional maker, cooperative and scarf carry **Sample data** labels. The interface identifies Devnet SOL as test money. [Frozen sample](../seed/demo.ts) · [Home screenshot](screens/home-desktop.webp) · [Passport screenshot](screens/maker-passport.webp) |

## Evidence to collect before a funded submission

- Record the genuine registration and lookalike registration on the stable origin. Run strict `pnpm smoke --url https://tibeb-passport.vercel.app` and add real Explorer links for both. [Release steps](BLOCKERS.md)
- Complete one purchase with Devnet test SOL, retain the receipt and the transaction link, and show the buyer’s possession under **My Passports**. Use the existing rehearsal’s separate item for recorded footage. [Demo script](DEMO_SCRIPT.md) · [Rehearsal command](../scripts/demo-flow.ts)
- Capture the final video and obtain the organizer’s eligibility and submission rules. The [pitch](PITCH.md), [mobile scanner image](screens/scan-mobile.webp) and [cooperative review image](screens/cooperative-review.webp) are ready to accompany the submission.
