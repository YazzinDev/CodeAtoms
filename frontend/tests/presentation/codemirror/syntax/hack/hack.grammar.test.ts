import { describe, expect, it } from "vitest";
import { parser as hackParser } from "../../../../../src/presentation/codemirror/syntax/hack/hack.grammar";
import { Stage } from "../../../../../src/domain/model/representation/Stage";
import { traceTextRepresentations } from "../../../../fixtures/syntax/grammarPrograms";

describe("HACK representation grammar", () => {
  it.each(traceTextRepresentations.filter((representation) => representation.stage === Stage.HACK))(
    "parses $representationId in $responsePath",
    ({ text }) => {
      // Arrange
      const parser = hackParser;

      // Act
      const syntaxTree = parser.configure({ strict: true }).parse(text);

      // Assert
      expect(syntaxTree.length).toBe(text.length);
    },
  );
});
