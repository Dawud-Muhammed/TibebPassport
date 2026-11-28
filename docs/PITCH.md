# Tibeb Passport

Scan the tag on an Ethiopian scarf to meet its maker and check which cooperative vouched for the story.

## The buyer’s question

The Ethiopian Tourist Trading Enterprise asks how artisans can share their stories and sell to buyers anywhere. Consider someone buying a netela online. They can see the weave in a photograph. They have only the seller’s word about the person behind the loom. Calling the scarf “handmade” gives them little to check.

## One scarf, one accountable issuer

A cooperative obtains the maker’s permission, adds a photograph and records the story. It signs that account of the work and prints a QR code for the hang tag. A buyer opens the passport in English or Amharic without connecting a wallet. They see who made the scarf, who signed the story, whether the published story still matches the recorded one, and who holds the passport.

In our fictional example, Alem spent 18 hours weaving a cotton netela in Addis Ababa. Her story remembers two soft knocks at the loom and the aunt who taught her to listen for them. The shop and passport mark this content **Sample data**. [Frozen sample](../seed/demo.ts)

## Why Solana

The cooperative issues each digital passport in its own Metaplex Core collection. A verifier can read the current owner from Solana and compare the collection authority to Tibeb’s cooperative registry. The maker’s narrative stays off chain. The record commits to its digest, and the cooperative’s signature binds that exact story to the named maker and passport. This lets a buyer check whether the published account was altered. [Verification implementation](../src/lib/solana/verify.ts)

At checkout, one transaction pays the cooperative, pays Tibeb and transfers ownership to the buyer’s wallet. If one instruction fails, none of those transfers take effect. A buyer can later find their digital passport by wallet address. [Purchase implementation](../src/lib/solana/purchase.ts) · [Transaction checks](QA_REPORT.md)

## Who pays

Cooperatives list for free. Tibeb earns its default 5% commission only when an item sells through the app. For the 1,200 ETB sample scarf, the fixed demonstration rate gives a price of 0.08 Devnet test SOL. The cooperative would receive 0.076 and Tibeb would receive 0.004. These are demonstration prices and test money. [Price calculation](../src/lib/domain/pricing.ts)

## An opportunity for ETTE and cooperatives

A cooperative already close to the maker can take responsibility for what it signs. ETTE could invite a pilot cooperative to bring one story collected with consent, print a tag and watch a buyer use it without coaching. A pilot would tell us whether the maker feels represented and whether a buyer can identify the issuer and explain what was verified. ETTE participation and any cooperative partnership remain prospective.

## What the demonstration supports

The two signed sample stories are stored in the project’s shared Upstash database. A read-only copy ships with the app for deployments without database credentials. One belongs to the fictional registered cooperative, the other to a lookalike issuer. Both addresses are reserved. Devnet registration stopped when the wallets lacked test SOL, so neither address has a confirmed passport and checkout stays closed. A buyer can still read Alem’s words and inspect the checks. [Judges’ walkthrough](https://tibeb-passport.vercel.app/demo) · [Scarf passport](https://tibeb-passport.vercel.app/p/79UvSYBjWr1x5SHsGwH7XwQTDZz8vsq4tFGTapK1EQbA) · [Lookalike passport](https://tibeb-passport.vercel.app/p/29FhPo3vAcX6GdegrqdeWhfZfb46bJFaypfAUDuKFzgw)

In a browser rehearsal using **local test fixtures**, the registered cooperative passed all four checks. The visually identical lookalike passed its signature check and failed the issuer check. A public mint, live sale and delivery still need confirmed Devnet transactions. [Fixture comparison](QA_NETWORK.md) · [Release evidence](PROGRESS.md)

**This record proves who vouched for this scarf. It does not prove the physical item cannot be copied.**

The next steps are real cooperative onboarding with field verification, a trial of tamper-evident physical tags and mobile money payments. Those are future work. [Open release items](BLOCKERS.md)
