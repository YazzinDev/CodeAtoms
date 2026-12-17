import { expect, it } from "vitest";
import emptyLoopTrace from "../../fixtures/live-compilation/empty-loop.json";
import {
  controlFlowTrace,
  optimizationStatesTrace,
} from "../../fixtures/live-compilation/compilationTraces";
import response from "../../fixtures/live-compilation/optimization-provenance/response.json";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";

it("keeps contextual navigation across optimization states through binary output", () => {
  // Arrange
  const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
  const graphIndices = buildGraphIndices(trace);
  const source = trace.representations.find(
    (representation) => representation.displayName === "Jack",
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
      (fragmentId) => graphIndices.representationByFragmentId.get(fragmentId)?.displayName,
    ),
  );

  // Assert
  expect([...contextualStages]).toEqual(
    expect.arrayContaining(["Optimized AST", "Optimized Jack", "VM", "Hack", "Binary"]),
  );
});

it.each([
  {
    body: "empty",
    trace: emptyLoopTrace,
    loopBody: "OA_24",
    enclosingBlockAfter: "OA_28",
    nextAst: "OPTIMIZED_AST_0_1",
    jackFragment: "OJ_31",
    hasOwnJackText: false,
  },
  {
    body: "nonempty",
    trace: response.trace,
    loopBody: "OA_182",
    enclosingBlockAfter: "OA_191",
    nextAst: "OPTIMIZED_AST_0_4",
    jackFragment: "OJ_364",
    hasOwnJackText: true,
  },
])(
  "finds the surviving enclosing block as context when the removed loop body is $body",
  (scenario) => {
    const trace = deserializeCompilationTrace(JSON.stringify(scenario.trace));
    const indices = buildGraphIndices(trace);

    const result = traverseRepresentationsBreadthFirst(scenario.loopBody, indices);
    const inNextAst = (id: string) =>
      indices.representationByFragmentId.get(id)?.id === scenario.nextAst;

    expect([...result.fragments].filter(inNextAst)).toEqual([]);
    expect([...result.contextualFragments].filter(inNextAst)).toEqual([
      scenario.enclosingBlockAfter,
    ]);
    // The empty body gets its JACK text from the loop. The nonempty body has its own JACK text.
    expect(result.fragments.has(scenario.jackFragment)).toBe(scenario.hasOwnJackText);
    expect(result.contextualFragments.has(scenario.jackFragment)).toBe(!scenario.hasOwnJackText);
  },
);

it("follows a retained statement directly even when its branch has its own JACK text", () => {
  const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
  const indices = buildGraphIndices(trace);

  // The then block contains the assignment to result in the constant if statement.
  const result = traverseRepresentationsBreadthFirst("OA_148", indices);
  const inNextAst = (id: string) =>
    indices.representationByFragmentId.get(id)?.id === "OPTIMIZED_AST_0_3";

  expect(result.fragments).toContain("OJ_333");
  expect([...result.fragments].filter(inNextAst)).toEqual(["OA_174"]);
  expect([...result.contextualFragments].filter(inNextAst)).toEqual([]);
});

it("includes both retained assignments when their constant branch is removed", () => {
  const indices = buildGraphIndices(controlFlowTrace());
  const result = traverseRepresentationsBreadthFirst("A_21", indices);
  const inNextAst = (id: string) =>
    indices.representationByFragmentId.get(id)?.id === "OPTIMIZED_AST_0";

  expect(new Set([...result.fragments].filter(inNextAst))).toEqual(new Set(["OA_42", "OA_45"]));
  expect([...result.contextualFragments].filter(inNextAst)).toEqual([]);
});

it("finds the folded result as context without selecting a sibling operand", () => {
  // Arrange
  const foldingTrace = optimizationStatesTrace();
  const foldingIndices = buildGraphIndices(foldingTrace);
  const step = foldingTrace.optimizationSteps[0];
  const relation = foldingTrace.relations.find(
    (candidate) => candidate.id === step.changeRelationId,
  )!;
  const expression = [...relation.sources][0];
  const result = [...relation.targets][0];
  const operands = (foldingIndices.childrenByFragmentId.get(expression) ?? []).filter(
    (fragmentId) => foldingIndices.fragmentById.get(fragmentId)?.type === "INTEGER_CONSTANT_NODE",
  );

  // Act
  const related = traverseRepresentationsBreadthFirst(operands[0], foldingIndices);

  // Assert
  expect(operands).toHaveLength(2);
  expect(related.contextualFragments).toContain(result);
  expect(related.fragments).not.toContain(operands[1]);
  expect(related.contextualFragments).not.toContain(operands[1]);
});
