import { describe, expect, it } from "vitest";
import { representationUnwrappedWidth } from "../../src/presentation/components/organisms/representation-panel/representationUnwrappedWidth";

/** Builds plain source content for panel sizing without fragment metadata. */
function sourceWidth(text: string): string {
  return representationUnwrappedWidth({ text, fragmentMappings: [] });
}

describe("Representation unwrapped width", () => {
  it("ignores standalone and trailing line comments when measuring code", () => {
    const longComment = "//" + "x".repeat(500);
    expect(sourceWidth(`${longComment}\nlet x = 1; ${longComment}`)).toBe(
      sourceWidth("let x = 1;"),
    );
  });
  it("ignores block comments while preserving line number space", () => {
    const blockComment = `/*${"long comment\n".repeat(100)}*/`;
    expect(sourceWidth(`${blockComment}\nreturn;`)).toBe(
      "calc(7ch + 3ch + var(--text-panel-extra-width))",
    );
  });
  it("counts comment markers inside strings as code", () => {
    const sourceText = 'do Output.printString("https://example.org/*text*/");';
    expect(sourceWidth(sourceText)).toBe(
      `calc(${sourceText.length}ch + 2ch + var(--text-panel-extra-width))`,
    );
  });
  it("preserves the position of code following an inline block comment", () => {
    expect(sourceWidth("let /*note*/ x = 1;")).toBe(sourceWidth("let          x = 1;"));
  });
  it("expresses code and line numbers in font-relative columns", () => {
    expect(sourceWidth("x".repeat(80))).toBe("calc(80ch + 2ch + var(--text-panel-extra-width))");
    expect(sourceWidth("1110110000010000")).toBe(
      "calc(16ch + 2ch + var(--text-panel-extra-width))",
    );
  });
  it("uses the longest line regardless of its position or line endings", () => {
    expect(sourceWidth("short\n" + "x".repeat(80))).toBe(sourceWidth("x".repeat(80) + "\r\nshort"));
  });
  it("accounts for tab stops and line number digits", () => {
    expect(sourceWidth("a\tb")).toBe(sourceWidth("a   b"));
    expect(sourceWidth(Array(1000).fill("x").join("\n"))).toBe(
      "calc(1ch + 4ch + var(--text-panel-extra-width))",
    );
  });
  it("lets the browser compare label widths and indentation at the active font size", () => {
    const nested = {
      fragmentId: "root",
      label: "x".repeat(20),
      children: [
        { fragmentId: "child", label: "x".repeat(19), children: [] },
        { fragmentId: "sibling", label: "short", children: [] },
      ],
    };
    expect(representationUnwrappedWidth({ roots: [nested] })).toBe(
      "max(calc(20ch + var(--tree-root-indent-width) + var(--tree-panel-extra-width)), calc(19ch + 1 * var(--tree-indent-width) + var(--tree-panel-extra-width)))",
    );
  });
  it("allows empty trees without reserving content space", () => {
    expect(representationUnwrappedWidth({ roots: [] })).toBe("0ch");
  });
});
