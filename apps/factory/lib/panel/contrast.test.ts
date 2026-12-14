import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BAND_COLOURS } from "./band";

// WCAG 2.x contrast ratio between two `#rrggbb` colours.
function ratio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const token = (name: string) => {
  const found = new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`, "i").exec(css);
  if (!found) throw new Error(`--${name} is not in globals.css`);
  return found[1];
};

describe("contrast (WCAG AA: 4.5 for text)", () => {
  it.each(Object.entries(BAND_COLOURS))("the %s band", (_name, colours) => {
    expect(ratio(colours.text, colours.background)).toBeGreaterThanOrEqual(4.5);
  });

  // Each pair is a text colour on a background the page puts it on.
  it.each([
    ["text", "table"],
    ["text", "page"],
    ["small", "table"],
    ["small", "page"],
    ["running", "table"],
    ["failed-text", "table"],
  ])("--%s on --%s", (text, background) => {
    expect(ratio(token(text), token(background))).toBeGreaterThanOrEqual(4.5);
  });

  // The text of a station the run did not need takes the colour of `.muted-text`, on the table and in the legend on the page.
  it("the text of a not-needed station", () => {
    const found = /\.muted-text\s*{\s*color:\s*var\(--([a-z-]+)\);/.exec(css);
    if (!found) throw new Error(".muted-text is not in globals.css");
    expect(ratio(token(found[1]), token("table"))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(token(found[1]), token("page"))).toBeGreaterThanOrEqual(4.5);
  });

  it("measures the ratio the way WCAG does: black on white is 21", () => {
    expect(ratio("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });
});
