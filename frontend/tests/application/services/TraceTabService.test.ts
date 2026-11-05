import { describe, expect, it } from "vitest";
import {
  osModuleTrace,
  bootstrapTrace,
  optimizationStatesTrace,
} from "../../fixtures/live-compilation/compilationTraces";
import {
  buildTraceTabs,
  belongsToTraceTab,
  selectMainViewRepresentations,
} from "../../../src/application/services/TraceTabService";
import { resolveRepresentationFragments } from "../../../src/application/services/TraceFocusService";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";

describe("OS and bootstrap tabs", () => {
  it.each([
    { label: "Helper.jack", stages: ["JACK", "AST", "VM", "HACK", "BINARY"] },
    { label: "Math (OS)", stages: ["VM", "HACK", "BINARY"] },
  ])("selects only the stages belonging to $label", ({ label, stages }) => {
    // Arrange
    const trace = osModuleTrace();
    const tab = buildTraceTabs(trace).find((traceTab) => traceTab.label === label)!;

    // Act
    const selectedRepresentations = trace.representations.filter((representation) =>
      belongsToTraceTab(representation, tab),
    );

    // Assert
    expect(selectedRepresentations.map((representation) => representation.stage)).toEqual(stages);
  });

  it("keeps the OS module separate from source file ownership", () => {
    // Arrange
    const trace = osModuleTrace();

    // Act
    const mathTab = buildTraceTabs(trace).find((traceTab) => traceTab.label === "Math (OS)")!;

    // Assert
    expect(mathTab.representations[0].sourceFile).toBeUndefined();
  });

  it("focuses the OS binary instructions separately from the caller's instructions", () => {
    // Arrange
    const trace = osModuleTrace();
    const tabs = buildTraceTabs(trace);
    const graphIndices = buildGraphIndices(trace);
    const projectTab = tabs.find((traceTab) => traceTab.label === "Helper.jack")!;
    const mathTab = tabs.find((traceTab) => traceTab.label === "Math (OS)")!;

    // Act
    const projectFragments = resolveRepresentationFragments(
      projectTab.representations,
      graphIndices,
    );
    const mathFragments = resolveRepresentationFragments(mathTab.representations, graphIndices);

    // Assert
    const mathBinary = [...mathFragments].filter(
      (fragmentId) => graphIndices.representationByFragmentId.get(fragmentId)?.stage === "BINARY",
    );
    expect(mathBinary).not.toHaveLength(0);
    expect(mathBinary.filter((fragmentId) => projectFragments.has(fragmentId))).toEqual([]);
  });

  it("gives bootstrap its own VM, Hack and binary views", () => {
    // Arrange
    const trace = bootstrapTrace();

    // Act
    const startupTab = buildTraceTabs(trace).find((traceTab) => traceTab.label === "Bootstrap")!;
    const selectedRepresentations = trace.representations.filter((representation) =>
      belongsToTraceTab(representation, startupTab),
    );

    // Assert
    expect(selectedRepresentations.map((representation) => representation.stage)).toEqual([
      "VM",
      "HACK",
      "BINARY",
    ]);
  });
});

describe("Main view optimization states", () => {
  it.each([
    {
      label: "Main.jack",
      expectedIds: [
        "JACK_0",
        "AST_0",
        "OPTIMIZED_AST_0_1",
        "OPTIMIZED_JACK_0_1",
        "VM_0",
        "HACK",
        "BINARY",
      ],
    },
    { label: "Helper.jack", expectedIds: ["JACK_1", "AST_1", "VM_1", "HACK", "BINARY"] },
  ])("shows the final stages for $label", ({ label, expectedIds }) => {
    // Arrange
    const trace = optimizationStatesTrace();
    const tab = buildTraceTabs(trace).find((traceTab) => traceTab.label === label)!;

    // Act
    const mainViewRepresentations = selectMainViewRepresentations(trace, tab);

    // Assert
    expect(mainViewRepresentations.map((representation) => representation.id)).toEqual(expectedIds);
  });

  it.each(["original", "intermediate"])(
    "navigates from the %s state through hidden optimization steps",
    (startingState) => {
      // Arrange
      const trace = optimizationStatesTrace();
      const graphIndices = buildGraphIndices(trace);
      const secondStep = trace.optimizationSteps[1];
      const secondRelation = trace.relations.find(
        (relation) => relation.id === secondStep.relationId,
      )!;
      const intermediateFragmentId = [...secondRelation.sources][0];
      const finalFragmentId = [...secondRelation.targets][0];
      const originalMapping = trace.relations.find(
        (relation) => relation.type === "MAPS_TO" && relation.targets.has(intermediateFragmentId),
      )!;
      const startingFragmentId =
        startingState === "original" ? [...originalMapping.sources][0] : intermediateFragmentId;

      // Act
      const relatedFragments = traverseRepresentationsBreadthFirst(
        startingFragmentId,
        graphIndices,
      );

      // Assert
      expect(graphIndices.representationByFragmentId.get(intermediateFragmentId)?.id).toBe(
        trace.optimizationSteps[0].afterAst,
      );
      expect(relatedFragments.fragments).toContain(finalFragmentId);
    },
  );
});
