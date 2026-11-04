import { describe, expect, it } from "vitest";
import ts from "typescript";
import { formatSource } from "../../scripts/format.mjs";
import { memberChains } from "../../scripts/member-chains.mjs";

function calls(source: string, name: string) {
  const file = ts.createSourceFile("example.tsx", source, ts.ScriptTarget.Latest, true);
  const result: string[] = [];
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && node.expression.getText(file) === name) {
      result.push(node.getText(file));
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return result;
}

describe("project formatting", () => {
  it("breaks range access chains at the dot instead of the bracket", async () => {
    const source = `const markers = (view: EditorView): readonly RectangleMarker[] =>
      view.state.field(field)[rangeKey].flatMap((range: SelectionRange): readonly RectangleMarker[] =>
        RectangleMarker.forRange(view, className, range),
      );`;
    const result = await formatSource("example.ts", source);
    expect(result).toMatch(/\.field\(field\)\[rangeKey\]\n\s+\.flatMap/);
    expect(await formatSource("example.ts", result)).toBe(result);
    expect(
      ts.transpileModule(result, {
        reportDiagnostics: true,
        compilerOptions: { jsx: ts.JsxEmit.Preserve },
      }).diagnostics,
    ).toEqual([]);
  });

  it("preserves comments and ignored chains when moving chain breaks", () => {
    const source = `const result = receiver
      /* explanation */ [key].map(callback);
// oxfmt-ignore
const ignored = receiver
  [key].map(callback);
const optional = receiver
  [key]?.map(callback);
`;
    expect(memberChains(source, "example.ts")).toBe(source);
  });

  it("removes extra spaces, repeated blank lines and trailing whitespace", async () => {
    const source = "const   value   =   1;   \n\n\n\nconst other=2;   \n\n\n";
    const result = await formatSource("example.ts", source);
    expect(result).toBe("const value = 1;\n\nconst other = 2;\n");
    expect(await formatSource("example.ts", result)).toBe(result);
  });

  it("expands every matching array call when one exceeds the width", async () => {
    const source = `const layers = [
      highlightLayer(field, "selectedDirectFragmentIds", "fragment-highlight"),
      highlightLayer(field, "selectedContextualFragmentIds", "fragment-contextual"),
      highlightLayer(field, "previewDirectFragmentIds", "fragment-preview"),
      highlightLayer(field, "previewContextualFragmentIds", "fragment-preview-contextual"),
    ];`;
    const result = await formatSource("example.ts", source, { printWidth: 80 });
    expect(calls(result, "highlightLayer")).toHaveLength(4);
    expect(calls(result, "highlightLayer").every((call) => call.includes("(\n"))).toBe(true);
    expect(await formatSource("example.ts", result, { printWidth: 80 })).toBe(result);
  });

  it("expands matching property calls including one-argument calls", async () => {
    const source = `function map(layers) {
      return {
        selectedDirectFragmentIds: mapRanges(layers.selectedDirectFragmentIds),
        selectedContextualFragmentIds: mapRanges(layers.selectedContextualFragmentIds),
        previewDirectFragmentIds: mapRanges(layers.previewDirectFragmentIds),
        previewContextualFragmentIds: mapRanges(layers.previewContextualFragmentIds),
      };
    }`;
    const result = await formatSource("example.ts", source, { printWidth: 80 });
    expect(calls(result, "mapRanges")).toHaveLength(4);
    expect(calls(result, "mapRanges").every((call) => call.includes("(\n"))).toBe(true);
    expect(await formatSource("example.ts", result, { printWidth: 80 })).toBe(result);
  });

  it("keeps short groups and unrelated functions compact", async () => {
    const source = `const values = [f(a), f(b), other(aVeryLongArgumentNameThatMakesTheFunctionCallExceedEightyCharacters, b)];`;
    const result = await formatSource("example.ts", source);
    expect(calls(result, "f")).toEqual(["f(a)", "f(b)"]);
  });

  it("preserves comments, strings, spreads and nested expressions in TSX", async () => {
    const source = `const values = [
      f(/* before */ "a,b" /* between,a,b */, nested("x,y") /* after */),
      f(...args),
      f(aVeryLongArgumentNameThatMakesTheFunctionCallExceedEightyCharacters, <div title="a,b" />),
    ];`;
    const result = await formatSource("example.tsx", source, { printWidth: 80 });
    expect(result).toContain('/* before */ "a,b"');
    expect(result).toContain('"a,b" /* between,a,b */,');
    expect(result).toContain('nested("x,y"), /* after */');
    expect(result).toContain("...args\n");
    expect(await formatSource("example.tsx", result, { printWidth: 80 })).toBe(result);
    expect(
      ts.transpileModule(result, {
        reportDiagnostics: true,
        compilerOptions: { jsx: ts.JsxEmit.Preserve },
      }).diagnostics,
    ).toEqual([]);
  });

  it("formats nested groups without moving calls between containers", async () => {
    const source = `const values = { inner: [f(a), f(aVeryLongArgumentNameThatDefinitelyMakesTheNestedFunctionCallExceedEightyCharacters, b)], other: [f(c)] };`;
    const result = await formatSource("example.ts", source, { printWidth: 80 });
    expect(calls(result, "f").map((call) => call.includes("\n"))).toEqual([true, true, false]);
    expect(await formatSource("example.ts", result, { printWidth: 80 })).toBe(result);
  });

  it("honors ignored containers", async () => {
    const source = `// oxfmt-ignore
const values = [f(a), f(aVeryLongArgumentNameThatMakesTheFunctionCallExceedEightyCharacters, b)];\n`;
    expect(await formatSource("example.ts", source)).toBe(source);
  });
});
