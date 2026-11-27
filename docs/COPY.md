# Language and copy review

The app reads the `tibeb-locale` preference on the server for every page. The default language is English. The switch offers “EN” and “አማ” and labels each choice in its own language for screen readers.

The English and Amharic navigation, metadata and disclosure text live in `src/lib/i18n/index.ts`. Component-specific bilingual strings can use the same translator with an explicit English and Amharic pair.

## Native-speaker review

All Amharic text is a draft pending review by an Amharic-speaking craft cooperative. Review the meaning of “vouched for”, the distinction between a digital record and the physical scarf, consent language, and the description of Devnet test money. Check names, materials, weaving terms and line breaks on the printed hang tag. Keep any revised registered story as a new record.

## Font credits

Bricolage Grotesque, Hanken Grotesk, JetBrains Mono and Noto Sans Ethiopic are self-hosted variable WOFF2 fonts. The Latin and Ethiopic subsets come from Fontsource Variable release 5.3.0. Their original SIL Open Font Licenses accompany the files in `src/app/fonts/`.
