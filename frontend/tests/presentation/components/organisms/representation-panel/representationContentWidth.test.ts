import { describe, expect, it } from "vitest";
import { representationContentWidth } from "../../../../../src/presentation/components/organisms/representation-panel/representationContentWidth";

const longLineComment = "//" + "x".repeat(500);
const multilineComment = `/*${"long comment\n".repeat(100)}*/`;
const stringWithCommentMarkers = 'do Output.printString("https://example.org/*text*/");';

describe("Representation content width", () => {
  it.each([
    {
      scenario: "ignores standalone and trailing comments",
      source: `${longLineComment}\nlet x = 1; ${longLineComment}`,
      codeColumns: 10,
      lineNumberColumns: 2,
    },
    {
      scenario: "ignores multiline comments but preserves line digits",
      source: `${multilineComment}\nreturn;`,
      codeColumns: 7,
      lineNumberColumns: 3,
    },
    {
      scenario: "counts comment markers inside strings",
      source: stringWithCommentMarkers,
      codeColumns: stringWithCommentMarkers.length,
      lineNumberColumns: 2,
    },
    {
      scenario: "preserves code position after an inline comment",
      source: "let /*note*/ x = 1;",
      codeColumns: 19,
      lineNumberColumns: 2,
    },
    {
      scenario: "measures long code in font-relative columns",
      source: "x".repeat(80),
      codeColumns: 80,
      lineNumberColumns: 2,
    },
    {
      scenario: "measures a binary word",
      source: "1110110000010000",
      codeColumns: 16,
      lineNumberColumns: 2,
    },
    {
      scenario: "finds the longest last line",
      source: "short\n" + "x".repeat(80),
      codeColumns: 80,
      lineNumberColumns: 2,
    },
    {
      scenario: "finds the longest first line with CRLF",
      source: "x".repeat(80) + "\r\nshort",
      codeColumns: 80,
      lineNumberColumns: 2,
    },
    {
      scenario: "expands tabs to column stops",
      source: "a\tb",
      codeColumns: 5,
      lineNumberColumns: 2,
    },
    {
      scenario: "reserves four digits for a thousand lines",
      source: Array(1000).fill("x").join("\n"),
      codeColumns: 1,
      lineNumberColumns: 4,
    },
  ])("$scenario", ({ source, codeColumns, lineNumberColumns }) => {
    // Arrange
    const content = { text: source, lineNumberMappings: [], fragmentTextMappings: [] };

    // Act
    const width = representationContentWidth(content);

    // Assert
    expect(width).toBe(
      `calc(${codeColumns}ch + ${lineNumberColumns}ch + var(--text-panel-extra-width))`,
    );
  });

  it("lets the browser compare label widths and indentation at the active font size", () => {
    // Arrange
    const nested = {
      fragmentId: "root",
      label: "x".repeat(20),
      children: [
        { fragmentId: "child", label: "x".repeat(19), children: [] },
        { fragmentId: "sibling", label: "short", children: [] },
      ],
    };

    // Act
    const width = representationContentWidth({ roots: [nested] });

    // Assert
    expect(width).toBe(
      "max(calc(20ch + var(--tree-root-indent-width) + var(--tree-panel-extra-width)), calc(19ch + 1 * var(--tree-indent-width) + var(--tree-panel-extra-width)))",
    );
  });

  it("allows empty trees without reserving content space", () => {
    // Arrange
    const content = { roots: [] };

    // Act
    const width = representationContentWidth(content);

    // Assert
    expect(width).toBe("0ch");
  });
});
