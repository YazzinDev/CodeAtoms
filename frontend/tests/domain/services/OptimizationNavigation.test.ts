import { expect, it } from "vitest";
import response from "../../fixtures/live-compilation/optimization-provenance/response.json";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import { JackStage } from "../../../src/domain/model/representation/JackStage";

it("keeps contextual navigation across optimization states through binary output", () => {
  // Arrange
  const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
  const graphIndices = buildGraphIndices(trace);
  const source = trace.representations.find(
    (representation) => representation.stage === JackStage.JACK,
  )!;
  if (!("text" in source.content)) {
    throw new Error("Expected JACK text");
  }
  const literalOffset = source.content.text.indexOf("1 + 2") + 4;
  const literalMapping = source.content.fragmentTextMappings.find((fragmentMapping) =>
    fragmentMapping.ranges.some(
      (range) => range.startOffset === literalOffset && range.endOffset === literalOffset,
    ),
  )!;

  // Act
  const result = traverseRepresentationsBreadthFirst(literalMapping.fragmentId, graphIndices);
  const contextualStages = new Set(
    [...result.contextualFragments].map(
      (fragmentId) => graphIndices.representationByFragmentId.get(fragmentId)?.stage,
    ),
  );

  // Assert
  expect([...contextualStages]).toEqual(
    expect.arrayContaining([
      JackStage.OPTIMIZED_AST,
      JackStage.OPTIMIZED_JACK,
      JackStage.VM,
      JackStage.HACK,
      JackStage.BINARY,
    ]),
  );
});
