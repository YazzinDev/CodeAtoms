import { describe, expect, it } from "vitest";
import {
  controlFlowTrace,
  optimizationStatesTrace,
} from "../../fixtures/live-compilation/compilationTraces";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import {
  resolveOptimizationComparison,
  scopeOptimizationGraph,
} from "../../../src/application/services/OptimizationComparisonService";

describe("Optimization comparison", () => {
  it("marks the relation roots and their JACK fragments for both retained statements", () => {
    // Arrange
    const trace = controlFlowTrace();
    const graphIndices = buildGraphIndices(trace);
    const step = trace.optimizationSteps[0];
    const relation = trace.relations.find((candidate) => candidate.id === step.relationId)!;

    // Act
    const comparison = resolveOptimizationComparison(trace, step, graphIndices);

    // Assert
    expect(relation.targets.size).toBe(2);
    expect([...comparison.beforeFragments]).toEqual(expect.arrayContaining([...relation.sources]));
    expect([...comparison.afterFragments]).toEqual(expect.arrayContaining([...relation.targets]));
    expect(
      [...comparison.beforeFragments].filter(
        (fragmentId) =>
          graphIndices.representationByFragmentId.get(fragmentId)?.id === comparison.beforeJack.id,
      ),
    ).not.toHaveLength(0);
    expect(
      [...comparison.afterFragments].filter(
        (fragmentId) =>
          graphIndices.representationByFragmentId.get(fragmentId)?.id === comparison.afterJack.id,
      ),
    ).toHaveLength(2);
  });

  it("leaves the after side unmarked when an assignment is removed", () => {
    // Arrange
    const trace = controlFlowTrace();
    const graphIndices = buildGraphIndices(trace);
    const step = trace.optimizationSteps.find(
      (candidate) => candidate.rule === "DEAD_ASSIGNMENT_ELIMINATION",
    )!;
    const comparison = resolveOptimizationComparison(trace, step, graphIndices);
    const scoped = scopeOptimizationGraph(graphIndices, comparison);
    const relation = trace.relations.find((candidate) => candidate.id === step.relationId)!;
    const removedFragmentId = [...relation.sources][0];

    // Act
    const related = traverseRepresentationsBreadthFirst(removedFragmentId, scoped);
    const afterIds = new Set([comparison.afterAst.id, comparison.afterJack.id]);

    // Assert
    expect(comparison.beforeFragments.size).toBeGreaterThan(0);
    expect(comparison.afterFragments).toEqual(new Set());
    expect(
      [...related.fragments].filter((fragmentId) =>
        afterIds.has(scoped.representationByFragmentId.get(fragmentId)!.id),
      ),
    ).toEqual([]);
  });

  it("restricts selection to the chosen four representations", () => {
    // Arrange
    const trace = controlFlowTrace();
    const graphIndices = buildGraphIndices(trace);
    const comparison = resolveOptimizationComparison(
      trace,
      trace.optimizationSteps[0],
      graphIndices,
    );

    // Act
    const scoped = scopeOptimizationGraph(graphIndices, comparison);

    // Assert
    const visibleIds = new Set([
      comparison.beforeJack.id,
      comparison.beforeAst.id,
      comparison.afterAst.id,
      comparison.afterJack.id,
    ]);
    expect(
      new Set(
        [...scoped.representationByFragmentId.values()].map((representation) => representation.id),
      ),
    ).toEqual(visibleIds);
    expect(scoped.fragmentById.size).toBeLessThan(graphIndices.fragmentById.size);
  });

  it("finds the folded result as context without selecting a sibling operand", () => {
    // Arrange
    const foldingTrace = optimizationStatesTrace();
    const foldingIndices = buildGraphIndices(foldingTrace);
    const step = foldingTrace.optimizationSteps[0];
    const comparison = resolveOptimizationComparison(foldingTrace, step, foldingIndices);
    const scoped = scopeOptimizationGraph(foldingIndices, comparison);
    const relation = foldingTrace.relations.find((candidate) => candidate.id === step.relationId)!;
    const expression = [...relation.sources][0];
    const result = [...relation.targets][0];
    const operands = (scoped.childrenByFragmentId.get(expression) ?? []).filter(
      (fragmentId) => scoped.fragmentById.get(fragmentId)?.type === "INTEGER_CONSTANT_NODE",
    );

    // Act
    const related = traverseRepresentationsBreadthFirst(operands[0], scoped);

    // Assert
    expect(operands).toHaveLength(2);
    expect(related.contextualFragments).toContain(result);
    expect(related.fragments).not.toContain(operands[1]);
    expect(related.contextualFragments).not.toContain(operands[1]);
  });
});
