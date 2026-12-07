import { describe, expect, it } from "vitest";
import ts from "typescript";
import { formatSource } from "../../scripts/format/format.mjs";
import { memberChains } from "../../scripts/format/member-chains.mjs";

/** Returns the source text of every call to the named function in a TypeScript or TSX snippet. */
function collectFunctionCallSourceTexts(sourceText: string, functionName: string): string[] {
  const parsedSource = ts.createSourceFile("example.tsx", sourceText, ts.ScriptTarget.Latest, true);
  const functionCallSourceTexts: string[] = [];
  function visitSyntaxNode(syntaxNode: ts.Node): void {
    // Match the called function so unrelated and nested calls keep their own expectations.
    if (
      ts.isCallExpression(syntaxNode) &&
      syntaxNode.expression.getText(parsedSource) === functionName
    ) {
      functionCallSourceTexts.push(syntaxNode.getText(parsedSource));
    }
    ts.forEachChild(syntaxNode, visitSyntaxNode);
  }
  visitSyntaxNode(parsedSource);
  return functionCallSourceTexts;
}

describe("project formatting", () => {
  it("breaks range access chains at the dot instead of the bracket", async () => {
    // Arrange
    const source = `const markers = (view: EditorView): readonly RectangleMarker[] =>
      view.state.field(field)[rangeKey].flatMap((range: SelectionRange): readonly RectangleMarker[] =>
        RectangleMarker.forRange(view, className, range),
      );`;

    // Act
    const result = await formatSource("example.ts", source);
    const formattedAgain = await formatSource("example.ts", result);
    const parsed = ts.transpileModule(result, {
      reportDiagnostics: true,
      compilerOptions: { jsx: ts.JsxEmit.Preserve },
    });

    // Assert
    expect(result).toMatch(/\.field\(field\)\[rangeKey\]\n\s+\.flatMap/);
    expect(formattedAgain).toBe(result);
    expect(parsed.diagnostics).toEqual([]);
  });

  it("preserves comments and ignored chains when moving chain breaks", () => {
    // Arrange
    const source = `const result = receiver
      /* explanation */ [key].map(callback);
// oxfmt-ignore
const ignored = receiver
  [key].map(callback);
const optional = receiver
  [key]?.map(callback);
`;

    // Act
    const formattedAgain = memberChains(source, "example.ts");

    // Assert
    expect(formattedAgain).toBe(source);
  });

  it("removes extra spaces, repeated blank lines and trailing whitespace", async () => {
    // Arrange
    const source = "const   value   =   1;   \n\n\n\nconst other=2;   \n\n\n";

    // Act
    const result = await formatSource("example.ts", source);
    const formattedAgain = await formatSource("example.ts", result);

    // Assert
    expect(result).toBe("const value = 1;\n\nconst other = 2;\n");
    expect(formattedAgain).toBe(result);
  });

  it("expands every matching array call when one exceeds the width", async () => {
    // Arrange
    const source = `const layers = [
      highlightLayer(field, "selectedDirectFragmentIds", "fragment-highlight"),
      highlightLayer(field, "selectedContextualFragmentIds", "fragment-contextual"),
      highlightLayer(field, "previewDirectFragmentIds", "fragment-preview"),
      highlightLayer(field, "previewContextualFragmentIds", "fragment-preview-contextual"),
    ];`;

    // Act
    const result = await formatSource("example.ts", source, { printWidth: 80 });
    const formattedAgain = await formatSource("example.ts", result, { printWidth: 80 });

    // Assert
    expect(collectFunctionCallSourceTexts(result, "highlightLayer")).toHaveLength(4);
    for (const formattedCall of collectFunctionCallSourceTexts(result, "highlightLayer")) {
      expect(formattedCall).toContain("(\n");
    }
    expect(formattedAgain).toBe(result);
  });

  it("expands matching property calls including one-argument calls", async () => {
    // Arrange
    const source = `function map(layers) {
      return {
        selectedDirectFragmentIds: mapRanges(layers.selectedDirectFragmentIds),
        selectedContextualFragmentIds: mapRanges(layers.selectedContextualFragmentIds),
        previewDirectFragmentIds: mapRanges(layers.previewDirectFragmentIds),
        previewContextualFragmentIds: mapRanges(layers.previewContextualFragmentIds),
      };
    }`;

    // Act
    const result = await formatSource("example.ts", source, { printWidth: 80 });
    const formattedAgain = await formatSource("example.ts", result, { printWidth: 80 });

    // Assert
    expect(collectFunctionCallSourceTexts(result, "mapRanges")).toHaveLength(4);
    for (const formattedCall of collectFunctionCallSourceTexts(result, "mapRanges")) {
      expect(formattedCall).toContain("(\n");
    }
    expect(formattedAgain).toBe(result);
  });

  it("keeps short groups and unrelated functions compact", async () => {
    // Arrange
    const source = `const values = [f(a), f(b), other(aVeryLongArgumentNameThatMakesTheFunctionCallExceedEightyCharacters, b)];`;

    // Act
    const result = await formatSource("example.ts", source);

    // Assert
    expect(collectFunctionCallSourceTexts(result, "f")).toEqual(["f(a)", "f(b)"]);
  });

  it("preserves comments, strings, spreads and nested expressions in TSX", async () => {
    // Arrange
    const source = `const values = [
      f(/* before */ "a,b" /* between,a,b */, nested("x,y") /* after */),
      f(...args),
      f(aVeryLongArgumentNameThatMakesTheFunctionCallExceedEightyCharacters, <div title="a,b" />),
    ];`;

    // Act
    const result = await formatSource("example.tsx", source, { printWidth: 80 });
    const formattedAgain = await formatSource("example.tsx", result, { printWidth: 80 });
    const parsed = ts.transpileModule(result, {
      fileName: "example.tsx",
      reportDiagnostics: true,
      compilerOptions: { jsx: ts.JsxEmit.Preserve },
    });

    // Assert
    expect(result).toContain('/* before */ "a,b"');
    expect(result).toContain('"a,b" /* between,a,b */,');
    expect(result).toContain('nested("x,y"), /* after */');
    expect(result).toContain("...args\n");
    expect(formattedAgain).toBe(result);
    expect(parsed.diagnostics).toEqual([]);
  });

  it("formats nested groups without moving calls between containers", async () => {
    // Arrange
    const source = `const values = { inner: [f(a), f(aVeryLongArgumentNameThatDefinitelyMakesTheNestedFunctionCallExceedEightyCharacters, b)], other: [f(c)] };`;

    // Act
    const result = await formatSource("example.ts", source, { printWidth: 80 });
    const formattedAgain = await formatSource("example.ts", result, { printWidth: 80 });

    // Assert
    expect(
      collectFunctionCallSourceTexts(result, "f").map((functionCallSource) =>
        functionCallSource.includes("\n"),
      ),
    ).toEqual([true, true, false]);
    expect(formattedAgain).toBe(result);
  });

  it("leaves arrays with an oxfmt-ignore comment unchanged", async () => {
    // Arrange
    const source = `// oxfmt-ignore
const values = [f(a), f(aVeryLongArgumentNameThatMakesTheFunctionCallExceedEightyCharacters, b)];\n`;

    // Act
    const formattedAgain = await formatSource("example.ts", source);

    // Assert
    expect(formattedAgain).toBe(source);
  });
});
