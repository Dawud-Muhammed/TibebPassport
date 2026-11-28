# Textile illustration and type

`public/demo/scarf.svg` is an original procedural illustration of folded cotton with a stepped tilet border. Its thread patterns and fringe are vector paths. It depicts the fictional sample item.

For a real registration, obtain the maker’s consent and upload a photograph through the Cooperative Console. Use a well-lit image of the whole textile, with its border visible. The upload keeps a WebP at most 1,200 pixels along its longest side and at most 150 KB. A replacement image or narrative belongs in a newly vouched record. Preserve the frozen sample story and its original media.

Bricolage Grotesque, Hanken Grotesk, JetBrains Mono and Noto Sans Ethiopic are served locally with next/font. Their SIL Open Font Licenses sit beside the font files under `src/app/fonts/`.

The display, body, address and Ethiopic faces come from the Bricolage Grotesque, Hanken Grotesk, JetBrains Mono and Noto project authors respectively. The English interface uses a 12,748-byte subset of Noto Sans Ethiopic made with fontTools. It contains the 43 Ethiopic characters used in the fixed bilingual labels, headline and disclosure. The complete font remains available for Amharic and additional maker text. [Font notices](../src/app/fonts) · [Typography review](COPY.md)

## Artwork and sample data

The favicon, Apple touch icon and two app icons use the diamond motif from the original Tibeb Band. The SVG is the editable source for the raster sizes. The scarf narrative and registry identities are fictional sample data. Preserve the recorded story bytes when making release images. [Icon source](../src/app/icon.svg) · [Band motifs](../src/components/tibeb-band.tsx) · [Sample record](../seed/demo.ts)

## Software credits

The project code is licensed under MIT. The individual packages keep their own licenses. Exact direct versions are in the package manifest, and the lockfile records the resolved dependency tree. [Project license](../LICENSE) · [Package manifest](../package.json) · [Lockfile](../pnpm-lock.yaml)

| Use | Projects | License |
| --- | --- | --- |
| Application and styling | Next.js, React, React DOM, server-only, Tailwind CSS | MIT |
| Solana transaction and wallet support | Solana web3.js | MIT |
| Wallet discovery and connection | Solana Wallet Adapter, Solana Wallet Standard adapter | Apache-2.0 |
| Asset and payment instructions | Metaplex Core, Metaplex Toolbox | Apache-2.0 |
| SDK and client configuration | Metaplex Umi, Umi Bundle Defaults | MIT |
| Ed25519 signing and verification | TweetNaCl.js | Unlicense |
| Hashing, signatures, text validation and encoding | noble-hashes, jose, Zod, bs58 | MIT |
| Canonical story serialization | canonicalize | Apache-2.0 |
| QR generation and printable type | node-qrcode, opentype.js | MIT |
| Camera QR decoding | jsQR | Apache-2.0 |
| Types and browser tests | TypeScript, Playwright | Apache-2.0 |
| Unit tests | Vitest | MIT |
| Accessibility tests | axe-core Playwright integration | MPL-2.0 |

## AI assistance

OpenAI Codex assisted with implementation, testing and documentation. The repository’s phase plan also names Claude. The available work history confirms Codex use only.

The market diorama in `public/demo/market-studio.webp` is original AI-generated editorial artwork made for this storefront. The image measures 1,240 × 827 and weighs 137,462 bytes. It was used in the previous home page design. Craft listings use their own stored images.

The weaving-workshop illustration in `public/demo/workshop-studio.webp` is original AI-generated editorial artwork on the cooperative landing page. It measures 780 × 520 and weighs 79,506 bytes.

## Craft collection artwork

An original transparent studio composition supplies four independent WebP images under `public/crafts/`. The four objects illustrate storefront categories and the clay pot is the 3D viewer’s fallback image. Listings and passports continue to use the images in their own records. The visual reference for placement and motion is the [animated HUSH storefront pin](https://www.pinterest.com/pin/1145181011536888707/).

The built-in image generation tool received the following brief. Produce four separate photographic cutouts on transparent alpha in an equal two-by-two contact sheet. In the upper left, place a coiled Ethiopian lidded basket with honey, chestnut and ivory stepped diamonds. In the upper right, place a burnished clay jebena. In the lower left, place a folded ivory netela with a rust woven border and tassels. In the lower right, place a carved footed walnut bowl. Keep each object whole, with consistent soft studio side lighting, tactile surfaces and space around its silhouette. Omit lettering, logos, a backdrop and other props. The individual files weigh 30–79 KB.

## Weaving-workshop cover and type

The built-in image-generation tool created an original editorial illustration for the homepage. The prompt requested a wide photographic-style view of a weaver’s hands guiding a wooden shuttle across an Ethiopian cotton netela, with a rust-and-black woven border, warm side light, and a naturally dark workshop on the left. No lettering or face appears. This is illustrative artwork. Catalogue photos come from individual listings. The desktop and phone crops are [loom-cover.webp](../public/crafts/loom-cover.webp) and [loom-small.webp](../public/crafts/loom-small.webp). The local Playfair Display bold italic face comes from the Fontsource distribution and is published under the [SIL Open Font License](../src/app/fonts/playfair-OFL.txt).
