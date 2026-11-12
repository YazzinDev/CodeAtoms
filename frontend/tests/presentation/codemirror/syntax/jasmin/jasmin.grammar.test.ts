import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parser } from "../../../../../src/presentation/codemirror/syntax/jasmin/jasmin.grammar";
import { backendFixtures } from "../../../../fixtures/syntax/grammarPrograms";

const programPaths = globSync("pascal/stups/**/*.j", { cwd: backendFixtures });

describe("jasmin syntax", () => {
  it.each(programPaths)("parses compiler fixture %s", (programPath) => {
    const sourceText = readFileSync(`${backendFixtures}/${programPath}`, "utf8");
    const syntaxTree = parser.configure({ strict: true }).parse(sourceText);
    expect(syntaxTree.length).toBe(sourceText.length);
  });

  it("represents directives, labels and instructions as separate lines", () => {
    const sourceText = ".method public static main()V\nL0:\nldc 2\ngoto L0\n.end method";
    const syntaxTree = parser.configure({ strict: true }).parse(sourceText);
    const treeDescription = syntaxTree.toString();

    expect(treeDescription).toContain("Directive");
    expect(treeDescription).toContain("LabelDeclaration");
    expect(treeDescription).toContain("Instruction");
    expect(treeDescription).toContain("Opcode");
    expect(treeDescription).toContain("Argument");
  });

  it("rejects a line without a directive, label or instruction", () => {
    expect(() => parser.configure({ strict: true }).parse("unknownOpcode 1")).toThrow();
  });
});
