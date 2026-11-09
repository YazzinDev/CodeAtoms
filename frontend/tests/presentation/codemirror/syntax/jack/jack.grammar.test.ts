import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parser as jackParser } from "../../../../../src/presentation/codemirror/syntax/jack/jack.grammar";
import { JackStage } from "../../../../../src/domain/model/representation/JackStage";
import {
  traceTextRepresentations,
  backendFixtures,
  jackPrograms,
} from "../../../../fixtures/syntax/grammarPrograms";

describe("JACK representation grammar", () => {
  it.each(jackPrograms)("parses the official JACK program %s", (programPath) => {
    // Arrange
    const sourceText = readFileSync(`${backendFixtures}/${programPath}`, "utf8");

    // Act
    const syntaxTree = jackParser.configure({ strict: true }).parse(sourceText);

    // Assert
    expect(syntaxTree.length).toBe(sourceText.length);
  });

  it("handles JACK comment endings and division independently", () => {
    // Arrange
    const sourceText = "class Main { /** comment **/ function int value() { return 8 / 2; } }";

    // Act
    const syntaxTree = jackParser.configure({ strict: true }).parse(sourceText);

    // Assert
    expect(syntaxTree.length).toBe(sourceText.length);
  });

  it.each(
    traceTextRepresentations.filter(
      (representation) =>
        representation.stage === JackStage.JACK ||
        representation.stage === JackStage.OPTIMIZED_JACK,
    ),
  )("parses $representationId in $responsePath", ({ text }) => {
    // Arrange
    const parser = jackParser;

    // Act
    const syntaxTree = parser.configure({ strict: true }).parse(text);

    // Assert
    expect(syntaxTree.length).toBe(text.length);
  });
});
