import { getStageTextContent } from "../support/traceText";
import { describe, expect, it } from "vitest";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import type { TreeNode } from "../../../src/domain/model/representation/content/TreeNode";
import { JackStage } from "../../../src/domain/model/representation/JackStage";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import { checkCompilationTrace } from "../../../src/domain/services/TraceValidator";
import { demoTraceFull } from "../../../src/infrastructure/demo/demoTraceFull";
import {
  expectMappedTextFragments,
  expectBinaryFieldsPartitionWords,
} from "../support/demoTraceAssertions";
import { executeStraightLineHack, expectMatchingHackEncoding } from "../support/straightLineHack";

describe("demoTraceFull", () => {
  it("includes all seven stages in compilation order", () => {
    // Arrange
    const trace = structuredClone(demoTraceFull);

    // Act
    const stages = trace.representations.map((representation) => [
      representation.stage,
      representation.sequenceNumber,
    ]);

    // Assert
    expect(stages).toEqual([
      [JackStage.JACK, 0],
      [JackStage.AST, 0],
      [JackStage.OPTIMIZED_AST, 1],
      [JackStage.OPTIMIZED_JACK, 1],
      [JackStage.VM, 2],
      [JackStage.HACK, 3],
      [JackStage.BINARY, 4],
    ]);
  });

  it.each([
    { sources: [], stage: JackStage.OPTIMIZED_JACK, expectedText: "let x = 5;" },
    { sources: [], stage: JackStage.VM, expectedText: "push constant 5\npop local 0" },
  ])("shows the folded result in $stage", ({ stage, expectedText }) => {
    // Arrange
    const trace = structuredClone(demoTraceFull);

    // Act
    const content = getStageTextContent(trace, stage);

    // Assert
    expect(content.text).toBe(expectedText);
  });

  it("has valid identities, endpoints, inclusive ranges and complete binary fields", () => {
    // Arrange
    const trace = structuredClone(demoTraceFull);

    // Act
    const validation = checkCompilationTrace(trace);

    // Assert
    expect(validation).toMatchObject({ isValid: true, errors: [] });
    expectMappedTextFragments(trace);
    expectBinaryFieldsPartitionWords(trace);
  });

  it("keeps tree children consistent with immediate containment relations", () => {
    // Arrange
    const trace = structuredClone(demoTraceFull);
    const nodes: TreeNode[] = trace.representations.flatMap((representation) =>
      "roots" in representation.content ? representation.content.roots : [],
    );

    // Act
    const indices = buildGraphIndices(trace);

    // Assert
    while (nodes.length > 0) {
      const node = nodes.pop()!;
      expect(indices.fragmentById.get(node.fragmentId), node.fragmentId).toBeDefined();
      expect(indices.childrenByFragmentId.get(node.fragmentId) ?? [], node.fragmentId).toEqual(
        node.children.map((child) => child.fragmentId),
      );
      nodes.push(...node.children);
    }
  });

  it("preserves direct provenance for the folded expression through binary", () => {
    // Arrange
    const indices = buildGraphIndices(structuredClone(demoTraceFull));

    // Act
    const expression = traverseRepresentationsBreadthFirst("J_EXPRESSION", indices);

    // Assert
    expect(expression.fragments).toEqual(
      new Set([
        "J_EXPRESSION",
        "A_EXPRESSION",
        "O_VALUE",
        "OJ_VALUE",
        "V_VALUE",
        "H_VALUE",
        "B_VALUE",
      ]),
    );
  });

  it("keeps an operand contextual after folding", () => {
    // Arrange
    const indices = buildGraphIndices(structuredClone(demoTraceFull));

    // Act
    const operand = traverseRepresentationsBreadthFirst("J_LEFT", indices);

    // Assert
    expect(operand.fragments).toEqual(new Set(["J_LEFT", "A_LEFT"]));
    expect(operand.contextualFragments).toContain("B_VALUE");
  });

  it("preserves direct assignment target provenance through binary", () => {
    // Arrange
    const indices = buildGraphIndices(structuredClone(demoTraceFull));

    // Act
    const related = traverseRepresentationsBreadthFirst("J_TARGET", indices);

    // Assert
    expect(related.fragments).toContain("B_TARGET");
  });

  it("preserves contextual assignment provenance from a binary destination field", () => {
    // Arrange
    const indices = buildGraphIndices(structuredClone(demoTraceFull));

    // Act
    const related = traverseRepresentationsBreadthFirst("B_14_DEST", indices);

    // Assert
    expect(related.fragments).toContain("H_14_DEST");
    expect(related.contextualFragments).toContain("J_TARGET");
  });

  it("records the expression-to-value optimization relation", () => {
    // Arrange
    const trace = structuredClone(demoTraceFull);

    // Act
    const optimizations = trace.relations.filter(
      (relation) => relation.type === RelationType.OPTIMIZED_TO,
    );

    // Assert
    expect(optimizations).toHaveLength(1);
    expect(optimizations[0]).toMatchObject({
      sources: new Set(["A_EXPRESSION"]),
      targets: new Set(["O_VALUE"]),
    });
  });

  it("encodes the folded assignment according to the Hack instruction table", () => {
    // Arrange
    const trace = structuredClone(demoTraceFull);

    // Act
    const assembly = getStageTextContent(trace, JackStage.HACK).text.split("\n");
    const words = getStageTextContent(trace, JackStage.BINARY).text.split("\n");

    // Assert
    expectMatchingHackEncoding(assembly, words);
  });

  it("stores the folded result in local zero and preserves the frame pointers", () => {
    // Arrange
    const stackBase = 256;
    const localBase = 300;
    const words = getStageTextContent(structuredClone(demoTraceFull), JackStage.BINARY).text.split(
      "\n",
    );
    const ram = new Uint16Array(32768);
    ram[0] = stackBase;
    ram[1] = localBase;

    // Act
    executeStraightLineHack(words, ram);

    // Assert
    expect(ram[localBase]).toBe(5);
    expect(ram[0]).toBe(stackBase);
    expect(ram[1]).toBe(localBase);
  });
});
