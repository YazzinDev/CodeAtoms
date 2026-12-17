import { describe, expect, it } from "vitest";
import {
  controlFlowTrace,
  optimizationStatesTrace,
} from "../../fixtures/live-compilation/compilationTraces";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import { resolveOptimizationComparison } from "../../../src/application/services/OptimizationComparisonService";

describe("Optimization comparison", () => {
  it("follows mappings through multiple views on the same side", () => {
    const trace = controlFlowTrace();
    const step = trace.optimizationSteps[0];
    const originalIndices = buildGraphIndices(trace);
    const originalComparison = resolveOptimizationComparison(trace, step, originalIndices);
    const jackFragmentId = [...originalComparison.beforeFragments].find(
      (fragmentId) =>
        originalIndices.representationByFragmentId.get(fragmentId)?.id ===
        step.beforeRepresentationIds[0],
    )!;
    const extraRepresentation = {
      id: "EXTRA_VIEW",
      displayName: "CUSTOM_VIEW",
      sources: [step.sourceFile],
      content: {
        text: "x",
        lineNumberMappings: [],
        fragmentTextMappings: [
          { fragmentId: "EXTRA_FRAGMENT", ranges: [{ startOffset: 0, endOffset: 0 }] },
        ],
      },
      fragments: [{ id: "EXTRA_FRAGMENT", type: "CUSTOM_FRAGMENT" }],
    };
    const extendedStep = {
      ...step,
      beforeRepresentationIds: [...step.beforeRepresentationIds, extraRepresentation.id],
    };
    const extendedTrace = {
      ...trace,
      representations: [...trace.representations, extraRepresentation],
      relations: [
        ...trace.relations,
        {
          id: "EXTRA_MAPPING",
          type: RelationType.MAPS_TO,
          sources: new Set([jackFragmentId]),
          targets: new Set(["EXTRA_FRAGMENT"]),
        },
      ],
    };

    const comparison = resolveOptimizationComparison(
      extendedTrace,
      extendedStep,
      buildGraphIndices(extendedTrace),
    );

    expect(comparison.beforeFragments).toContain("EXTRA_FRAGMENT");
    expect(comparison.afterFragments).not.toContain("EXTRA_FRAGMENT");
  });

  it("marks the relation roots and their JACK fragments for both retained statements", () => {
    // Arrange
    const trace = controlFlowTrace();
    const graphIndices = buildGraphIndices(trace);
    const step = trace.optimizationSteps[0];
    const relation = trace.relations.find((candidate) => candidate.id === step.changeRelationId)!;

    // Act
    const comparison = resolveOptimizationComparison(trace, step, graphIndices);

    // Assert
    expect(relation.targets.size).toBe(2);
    expect([...comparison.beforeFragments]).toEqual(expect.arrayContaining([...relation.sources]));
    expect([...comparison.afterFragments]).toEqual(expect.arrayContaining([...relation.targets]));
    expect(
      [...comparison.beforeFragments].filter(
        (fragmentId) =>
          graphIndices.representationByFragmentId.get(fragmentId)?.id ===
          comparison.beforeRepresentations[0].id,
      ),
    ).not.toHaveLength(0);
    expect(
      [...comparison.afterFragments].filter(
        (fragmentId) =>
          graphIndices.representationByFragmentId.get(fragmentId)?.id ===
          comparison.afterRepresentations[0].id,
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
    const relation = trace.relations.find((candidate) => candidate.id === step.changeRelationId)!;
    const removedFragmentId = [...relation.sources][0];

    // Act
    const related = traverseRepresentationsBreadthFirst(removedFragmentId, graphIndices);
    const afterIds = new Set(
      comparison.afterRepresentations.map((representation) => representation.id),
    );

    // Assert
    expect(comparison.beforeFragments.size).toBeGreaterThan(0);
    expect(comparison.afterFragments).toEqual(new Set());
    expect(
      [...related.fragments].filter((fragmentId) =>
        afterIds.has(graphIndices.representationByFragmentId.get(fragmentId)!.id),
      ),
    ).toEqual([]);
  });

  it("marks the after side and retains the incoming relation for an insertion", () => {
    // Arrange
    const trace = optimizationStatesTrace();
    const step = trace.optimizationSteps[0];
    const changeRelation = trace.relations.find(
      (relation) => relation.id === step.changeRelationId,
    )!;
    const insertion = { ...changeRelation, sources: new Set<string>() };
    const insertionTrace = {
      ...trace,
      relations: trace.relations.map((relation) =>
        relation === changeRelation ? insertion : relation,
      ),
    };
    const graphIndices = buildGraphIndices(insertionTrace);

    // Act
    const comparison = resolveOptimizationComparison(insertionTrace, step, graphIndices);

    // Assert
    expect(comparison.beforeFragments).toEqual(new Set());
    for (const target of insertion.targets) {
      expect(comparison.afterFragments).toContain(target);
      expect(graphIndices.incomingRelations.get(target)).toContain(insertion);
    }
  });
});
