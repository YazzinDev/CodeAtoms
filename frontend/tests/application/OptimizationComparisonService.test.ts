import { describe, expect, it } from "vitest";
import response from "../fixtures/live-compilation/optimization-control-flow/response.json";
import foldingResponse from "../fixtures/live-compilation/optimization-states/response.json";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../src/domain/services/GraphTraversal";
import {
  resolveOptimizationComparison,
  scopeOptimizationGraph,
} from "../../src/application/services/OptimizationComparisonService";

const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
const graphIndices = buildGraphIndices(trace);

describe("Optimization comparison", () => {
  it("marks the relation roots and their JACK fragments for both retained statements", () => {
    const step = trace.optimizationSteps[0];
    const relation = trace.relations.find((candidate) => candidate.id === step.relationId)!;
    const comparison = resolveOptimizationComparison(trace, step, graphIndices);
    expect(relation.targets.size).toBe(2);
    expect(
      [...relation.sources].every((fragmentId) => comparison.beforeFragments.has(fragmentId)),
    ).toBe(true);
    expect(
      [...relation.targets].every((fragmentId) => comparison.afterFragments.has(fragmentId)),
    ).toBe(true);
    expect(
      [...comparison.beforeFragments].some(
        (fragmentId) =>
          graphIndices.representationByFragmentId.get(fragmentId)?.id === comparison.beforeJack.id,
      ),
    ).toBe(true);
    expect(
      [...comparison.afterFragments].filter(
        (fragmentId) =>
          graphIndices.representationByFragmentId.get(fragmentId)?.id === comparison.afterJack.id,
      ),
    ).toHaveLength(2);
  });

  it("leaves the after side unmarked when an assignment is removed", () => {
    const step = trace.optimizationSteps.find(
      (candidate) => candidate.rule === "DEAD_ASSIGNMENT_ELIMINATION",
    )!;
    const comparison = resolveOptimizationComparison(trace, step, graphIndices);
    expect(comparison.beforeFragments.size).toBeGreaterThan(0);
    expect(comparison.afterFragments.size).toBe(0);
    const scoped = scopeOptimizationGraph(graphIndices, comparison);
    const relation = trace.relations.find((candidate) => candidate.id === step.relationId)!;
    const removedFragmentId = [...relation.sources][0];
    const related = traverseRepresentationsBreadthFirst(removedFragmentId, scoped);
    const afterIds = new Set([comparison.afterAst.id, comparison.afterJack.id]);
    expect(
      [...related.fragments].some((fragmentId) =>
        afterIds.has(scoped.representationByFragmentId.get(fragmentId)!.id),
      ),
    ).toBe(false);
  });

  it("restricts selection to the chosen four representations", () => {
    const comparison = resolveOptimizationComparison(
      trace,
      trace.optimizationSteps[0],
      graphIndices,
    );
    const scoped = scopeOptimizationGraph(graphIndices, comparison);
    const visibleIds = new Set([
      comparison.beforeJack.id,
      comparison.beforeAst.id,
      comparison.afterAst.id,
      comparison.afterJack.id,
    ]);
    expect(
      [...scoped.representationByFragmentId.values()].every((representation) =>
        visibleIds.has(representation.id),
      ),
    ).toBe(true);
    expect(scoped.fragmentById.size).toBeLessThan(graphIndices.fragmentById.size);
  });

  it("finds the folded result as context without selecting a sibling operand", () => {
    const foldingTrace = deserializeCompilationTrace(JSON.stringify(foldingResponse.trace));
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
    expect(operands).toHaveLength(2);
    const related = traverseRepresentationsBreadthFirst(operands[0], scoped);
    expect(related.contextualFragments).toContain(result);
    expect(related.fragments).not.toContain(operands[1]);
    expect(related.contextualFragments).not.toContain(operands[1]);
  });
});
