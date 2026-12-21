import { contrast, type Color } from "./support/colorContrast";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const theme = readFileSync(new URL("../../src/code-theme.css", import.meta.url), "utf8");
const syntaxColorNames = [
  "syntax-keyword",
  "syntax-type",
  "syntax-function",
  "syntax-neutral",
  "syntax-label",
  "syntax-register",
  "syntax-segment",
  "syntax-builtin",
  "syntax-constant",
  "syntax-number",
  "syntax-string",
];

function hexColor(name: string): Color {
  const match = theme.match(new RegExp(`--${name}:\\s*#([0-9a-f]{6})\\s*;`, "i"));
  if (!match) {
    throw new Error(`Missing hex color: ${name}`);
  }
  return [0, 2, 4].map(
    (offset) => parseInt(match[1].slice(offset, offset + 2), 16) / 255,
  ) as unknown as Color;
}

function overlayColor(name: string, background: Color): Color {
  const match = theme.match(
    new RegExp(`--${name}:\\s*rgb\\((\\d+) (\\d+) (\\d+) / (\\d+)%\\)\\s*;`),
  );
  if (!match) {
    throw new Error(`Missing translucent color: ${name}`);
  }
  const opacity = Number(match[4]) / 100;
  return background.map(
    (channel, index) => (Number(match[index + 1]) / 255) * opacity + channel * (1 - opacity),
  ) as unknown as Color;
}

describe("code text contrast", () => {
  it("meets AAA contrast for comments on white", () => {
    expect(contrast(hexColor("syntax-comment"), [1, 1, 1])).toBeGreaterThanOrEqual(7);
  });

  it("keeps other-file code readable on plain, preview and selected surfaces", () => {
    const white: Color = [1, 1, 1];
    const muted = hexColor("code-muted");
    expect(contrast(muted, white)).toBeGreaterThanOrEqual(7);
    const selected = hexColor("code-muted-selected");
    expect(contrast(muted, overlayColor("code-selection-preview", white))).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(selected, hexColor("code-selection"))).toBeGreaterThanOrEqual(7);
  });

  it("distinguishes the context outline from plain and selected code backgrounds", () => {
    const outline = hexColor("code-context");
    expect(contrast(outline, [1, 1, 1])).toBeGreaterThanOrEqual(3);
    expect(contrast(outline, hexColor("code-selection"))).toBeGreaterThanOrEqual(3);
  });

  it.each(syntaxColorNames)(
    "keeps %s legible over selection and optimization highlights",
    (syntaxColorName) => {
      const white: Color = [1, 1, 1];
      const selection = hexColor("code-selection");
      const backgrounds = [
        white,
        selection,
        overlayColor("code-added", white),
        overlayColor("code-removed", white),
        overlayColor("code-removed-stripe", overlayColor("code-removed", white)),
        overlayColor("code-added", selection),
        overlayColor("code-removed", selection),
        overlayColor("code-removed-stripe", overlayColor("code-removed", selection)),
      ];
      for (const background of backgrounds) {
        expect(contrast(hexColor(syntaxColorName), background)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
