import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parser as vmParser } from "../../../../../src/presentation/codemirror/syntax/vm/vm.grammar";
import { Stage } from "../../../../../src/domain/model/representation/Stage";
import {
  traceTextRepresentations,
  backendFixtures,
  vmPrograms,
} from "../../../../fixtures/syntax/grammarPrograms";

describe("VM representation grammar", () => {
  it.each(vmPrograms)("parses compiler VM output %s", (programPath) => {
    // Arrange
    const sourceText = readFileSync(`${backendFixtures}/${programPath}`, "utf8");

    // Act
    const syntaxTree = vmParser.configure({ strict: true }).parse(sourceText);

    // Assert
    expect(syntaxTree.length).toBe(sourceText.length);
  });

  it.each(traceTextRepresentations.filter((representation) => representation.stage === Stage.VM))(
    "parses $representationId in $responsePath",
    ({ text }) => {
      // Arrange
      const parser = vmParser;

      // Act
      const syntaxTree = parser.configure({ strict: true }).parse(text);

      // Assert
      expect(syntaxTree.length).toBe(text.length);
    },
  );
});
