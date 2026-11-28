# Submission checklist

Reviewed November 28, 2026. The official rules file contains a placeholder, so this checklist applies the repository’s default hackathon requirements. Event dates, eligibility, submission format and deadline still require an organizer’s rules. [Rules file](HACKATHON_RULES.md) · [Default requirements, §11](../AGENTS.md)

| Default requirement | Status | Evidence |
| --- | --- | --- |
| Public repository | Done | GitHub reported `PUBLIC` for [Dawud-Muhammed/TibebPassport](https://github.com/Dawud-Muhammed/TibebPassport). |
| MIT license | Done | The repository includes the [MIT license](../LICENSE). The font licenses accompany their files. [Font directory](../src/app/fonts/) |
| Original work created during the event | Eligibility unverified | The project’s dated development history begins November 27, 2026. The scarf illustration and frozen sample story are documented. Comparing those dates with the event window requires the missing rules. [First commit](https://github.com/Dawud-Muhammed/TibebPassport/commit/a9b26b7) · [Illustration provenance](ASSETS.md) · [Sample story](../seed/demo.ts) |
| Honest Git history | Done | The initial manual, scaffold and later work have distinct dated conventional commits. The phase log records tests, blockers and actual commit identifiers. [Commit history](https://github.com/Dawud-Muhammed/TibebPassport/commits/main/) · [Progress](PROGRESS.md) |
| README with setup and tests | Done | The [README](../README.md) and [package scripts](../package.json) identify local setup, Devnet initialization and the release checks. [QA report](QA_REPORT.md) |
| Live demo URL | Public site available for a fresh recording | On 28 November the operator reset the live Upstash records and kept admin access. The committed sample catalogue and earlier Solana transactions are historical evidence. [Live site](https://tibeb-passport.vercel.app) · [Historical catalogue](../seed/catalog.json) |
| Demo video script | Ready to record | The one-minute script starts with the Ethiopian Tourist Trading Enterprise’s challenge and follows a newly registered scarf. A three-minute cut and a labeled earlier-sale option are included. A submitted video is still outstanding. [Recording guide](DEMO_SCRIPT.md) |
| Devnet transaction links | Earlier rehearsal confirmed | Both scarf registrations and a separate practice payment were recorded on Solana before the database reset. The dated log links to their Explorer records. [Registration and payment evidence](PROGRESS.md#transaction-links) |
| Disclosure of AI coding tools | Done | OpenAI Codex assisted implementation, testing and documentation. The phase brief also names Claude. The checked-in record does not independently establish a Claude contribution. [Project README](../README.md) · [Phase brief](../PROMPTS.md) |
| Third-party libraries credited | Done | The [README](../README.md), [exact dependencies](../package.json) and [type and illustration credits](ASSETS.md) identify the libraries, tooling and fonts. |
| Secrets absent from the repository | Checked | The release gate scanned the worktree, staging area, Git history and built browser files. No configured secrets were detected. Signing keys and private environment files are ignored. [Scan implementation](../scripts/check-secrets.ts) · [Scan results](QA_REPORT.md) · [Ignore rules](../.gitignore) |
| Sample data labelled | Done | The fictional maker, cooperative and scarf carry **Sample data** labels. The interface identifies Devnet SOL as test money. [Frozen sample](../seed/demo.ts) · [Home screenshot](screens/home-desktop.webp) · [Passport screenshot](screens/maker-passport.webp) |

## Evidence to collect for the fresh recording

- Register one new practice scarf, scan its tag, and film the actual verification result. Save the public link from **Passport record**. [Fresh-workshop instructions](DEMO_SCRIPT.md#prepare-one-new-scarf)
- When the new purchase confirms, record its payment breakdown and the same scarf under **My Passports**. If you use the earlier confirmed transaction, keep the dated caption shown in the script. [One-minute script](DEMO_SCRIPT.md#record-the-60-second-submission)
- Capture the final video and obtain the organizer’s eligibility and submission rules. The [pitch](PITCH.md), [mobile scanner image](screens/scan-mobile.webp) and [cooperative review image](screens/cooperative-review.webp) are ready to accompany the submission.
