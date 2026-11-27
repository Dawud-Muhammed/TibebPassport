import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TibebBand, weave } from "./tibeb-band";

it("weaves the same design from the same digest, across renders and hex case", () => {
  const seed = "a784ce".repeat(10);
  expect(weave(seed.toUpperCase())).toEqual(weave(seed));
  expect(renderToStaticMarkup(<TibebBand seed={seed} />)).toEqual(
    renderToStaticMarkup(<TibebBand seed={seed} />),
  );
  expect(weave(seed + "b5")).not.toEqual(weave(seed + "b4"));
});

it("renders the same motifs at each of the three print sizes", () => {
  for (const [size, height] of [
    ["hairline", 6],
    ["edge", 16],
    ["tag", 28],
  ] as const) {
    const svg = renderToStaticMarkup(<TibebBand seed="348abc" size={size} />);
    expect(svg).toContain(`height="${height}"`);
    expect(svg).toContain('aria-hidden="true"');
    expect(svg.match(/<path /g)).toHaveLength(9);
  }
});
