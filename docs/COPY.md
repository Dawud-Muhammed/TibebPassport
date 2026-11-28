# Language and copy review

The app reads the `tibeb-locale` preference on the server for every page. The default language is English. The switch offers “EN” and “አማ” and labels each choice in its own language for screen readers.

The English and Amharic navigation, metadata and disclosure text live in `src/lib/i18n/index.ts`. Component-specific bilingual strings can use the same translator with an explicit English and Amharic pair.

## Interface review · 28 November 2026

The navigation, checkout, receipt, maker workspace, scanner and error screens use English and Amharic labels. The home page offers the sample scarf to visitors without a tag and links makers to registration. The getting-started guide follows a shopper from the maker’s story to a practice purchase and the buyer’s passports. The language controls include the visible abbreviations in their accessible names. The shared passport image identifies Devnet test money in both languages. The footer shows the disclosure in the selected language. The primary screens explain practice money and use everyday terms for checking a scarf, paying and finding a passport. Wallet addresses, transaction signatures, currency codes and UTC timestamps retain their standard notation.

A review of production TSX, text attributes and styles found no prohibited marketing phrases, decorative emoji, gradients or text weights below 500. The illustrations are drawn for the demo. The verification stamp and sequential checks use short transitions. The skeleton appears once over 260 ms. The reduced-motion preference removes staggered delays and shortens animation and transition durations.

The Playwright accessibility suite checks rendered routes in desktop English and 360px Amharic. It also exercises keyboard opening and dismissal of a proof drawer, checks accessible names and landmarks, and measures mobile tap targets and horizontal overflow. A label counts toward the clickable area of its associated checkbox. The November 28 run passed across 22 routes and the open proof dialog in each language, using an isolated sample for the recorded passport, tag, receipt and buyer holdings. The 360px run also confirmed 48px hit areas in the proof drawer after its copy button and Explorer links were enlarged.

## Native-speaker review

All Amharic text is a draft pending review by an Amharic-speaking craft cooperative. Review the meaning of “vouched for”, the distinction between a digital record and the physical scarf, consent language, and the description of Devnet test money. Check names, materials, weaving terms and line breaks on the printed hang tag. Keep any revised registered story as a new record.

## Font credits

Bricolage Grotesque, Hanken Grotesk, JetBrains Mono and Noto Sans Ethiopic are self-hosted variable WOFF2 fonts. The Latin and Ethiopic subsets come from Fontsource Variable release 5.3.0. Their original SIL Open Font Licenses accompany the files in `src/app/fonts/`.

## Marketplace trial

The new English and Amharic purchase, cooperative application, field visit, review, delivery, consent, privacy and dispute flows also need native-speaker review. Confirm the tax and delivery wording with the operators who will use it. Both date formats represent the same instant in Addis Ababa.

The wood storefront introduces the Amharic hero headline, craft category shelf controls, and separate registration and sign-in forms. Include these strings and the new-account and second-code messages in the native-speaker review.

Review the new Ethiopian craft cover, pottery controls, three film chapters and their transcript in both languages. The optional admin demo uses an email address as a username; copy on this path should not imply that entering the password sends an email or a text message.
