import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parser } from "../../../../../src/presentation/codemirror/syntax/pascal/pascal.grammar";
import { backendFixtures } from "../../../../fixtures/syntax/grammarPrograms";

const programPaths = globSync("pascal/stups/**/*.pas", { cwd: backendFixtures });

describe("pascal syntax", () => {
  it.each(programPaths)("parses compiler fixture %s", (programPath) => {
    const sourceText = readFileSync(`${backendFixtures}/${programPath}`, "utf8");
    const syntaxTree = parser.configure({ strict: true }).parse(sourceText);
    expect(syntaxTree.length).toBe(sourceText.length);
  });

  it("represents declarations, control flow and expression precedence", () => {
    const sourceText =
      "program Example; var x: integer; begin if x > 0 then x := 1 + 2 * 3 else x := 4 end.";
    const syntaxTree = parser.configure({ strict: true }).parse(sourceText);
    const treeDescription = syntaxTree.toString();

    expect(treeDescription).toContain("VariableDeclaration");
    expect(treeDescription).toContain("IfStatement");
    expect(treeDescription).toContain("ComparisonOperator");
    expect(treeDescription).toContain("AdditiveOperator");
    expect(treeDescription).toContain("MultiplicativeOperator");
    expect(treeDescription).toContain("Assignment");
  });

  it("rejects invalid program structure in strict mode", () => {
    expect(() => parser.configure({ strict: true }).parse("program Example; var := 2;")).toThrow();
  });

  it("assigns else to the nearest if statement", () => {
    const sourceText =
      "program Example; begin if true then if false then writeln(1) else writeln(2) end.";
    const syntaxTree = parser.configure({ strict: true }).parse(sourceText);
    let enclosingNode = syntaxTree.resolveInner(sourceText.indexOf("else"), 1);
    // The closest if ancestor identifies which branch owns the else token.
    while (enclosingNode.name !== "IfStatement" && enclosingNode.parent !== null) {
      enclosingNode = enclosingNode.parent;
    }
    expect(sourceText.slice(enclosingNode.from, enclosingNode.to)).toBe(
      "if false then writeln(1) else writeln(2)",
    );
  });
});
