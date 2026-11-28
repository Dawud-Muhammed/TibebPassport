# From loom to passport

The 12-second silent film at `/film` has three four-second chapters. The poster, transcript, loom photograph and English or Amharic copy can be read before playback. Selecting **Play film** loads the Remotion Player and the Rive chapter control. When reduced motion is selected, this opens a still frame. The viewer can choose a chapter, scrub, or press Play to watch. The preference also removes the movement within each shot and the chapter button’s turn.

## Editing the film

- The frame-based Remotion composition is [composition.tsx](../src/components/craft-film/composition.tsx). The captions and timing are in [story.ts](../src/components/craft-film/story.ts). The loom and textile use existing Tibeb artwork.
- The woven diamond on **Next chapter** is an original Tibeb Rive drawing. The [editable source](../src/components/craft-film/author-mark.mjs) writes a version 7 Rive file containing the artboard, colored threads, animation and one-shot playback state machine. Run `node src/components/craft-film/author-mark.mjs` after changing the drawing to rebuild [woven-mark.riv](../public/film/woven-mark.riv). The drawing and its authoring source use the project's MIT license. The file encoding follows the published [Rive runtime type definitions](https://github.com/rive-app/rive-runtime/tree/aa5f224b796e9ed83c4b2c1b25a9567d3dbdde9a/include/rive/generated).
- The Rive Canvas runtime is MIT licensed. Both the primary and compatibility WebAssembly binaries come from the pinned npm package and are served by Tibeb. Compilation requires the `wasm-unsafe-eval` permission on the film document. The chapter button keeps working if the icon is unavailable. [Rive runtime](https://github.com/rive-app/rive-wasm) · [Runtime Loader](https://rive.app/docs/runtimes/web/rive-parameters)
- The Remotion Player and Remotion composition runtime use the Remotion license. The version used here permits free use by individuals, nonprofits, qualifying evaluations and for-profit teams with up to three employees. Other commercial organizations need a company license. [License distributed with this version](https://github.com/remotion-dev/remotion/blob/v4.0.547/LICENSE.md) · [Remotion licensing](https://www.remotion.dev/license)

## Testing playback

Run `pnpm exec playwright test e2e/craft-film.spec.ts` against a release build. The tests open the transcript, verify that playback advances, sample actual canvas pixels during the chapter change, check keyboard navigation, exercise reduced motion, and force the Rive asset to fail. The first test checks that the page contacts only its own origin and receives no browser content-security-policy violations.

The Remotion 4.0.547 Player also inserts a fixed preview stylesheet. The film document permits that exact stylesheet with its SHA-256 digest. When upgrading Remotion, compute the digest of the new version’s preview CSS before changing the policy and rerun the browser test. The film uses Remotion’s default internal player class.
