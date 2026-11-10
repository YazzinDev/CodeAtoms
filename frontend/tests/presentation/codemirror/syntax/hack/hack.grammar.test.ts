import { describe, expect, it } from "vitest";
import { parser as hackParser } from "../../../../../src/presentation/codemirror/syntax/hack/hack.grammar";
import { traceTextRepresentations } from "../../../../fixtures/syntax/grammarPrograms";

describe("HACK representation grammar", () => {
  it.each(
    traceTextRepresentations.filter((representation) => representation.displayName === "Hack"),
  )("parses $representationId in $responsePath", ({ text }) => {
    // Arrange
    const parser = hackParser;

    // Act
    const syntaxTree = parser.configure({ strict: true }).parse(text);

    // Assert
    expect(syntaxTree.length).toBe(text.length);
  });
});
