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

type Color = readonly [number, number, number];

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

function luminance(color: Color): number {
  const linear = color.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(first: Color, second: Color): number {
  const firstLuminance = luminance(first);
  const secondLuminance = luminance(second);
  return (
    (Math.max(firstLuminance, secondLuminance) + 0.05) /
    (Math.min(firstLuminance, secondLuminance) + 0.05)
  );
}

describe("code text contrast", () => {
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
        overlayColor("code-added", selection),
        overlayColor("code-removed", selection),
      ];
      for (const background of backgrounds) {
        expect(contrast(hexColor(syntaxColorName), background)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
