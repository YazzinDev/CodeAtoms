import { describe, expect, it } from "vitest";
import {
  osFixtureFragments,
  osModuleTrace,
  bootstrapFixtureFragments,
  bootstrapTrace,
  optimizationStatesTrace,
} from "../../fixtures/live-compilation/compilationTraces";
import {
  buildTraceTabs,
  belongsToTraceTab,
  selectMainViewRepresentations,
  resolveFragmentTraceTabKey,
} from "../../../src/application/services/TraceTabService";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import { RelationType } from "../../../src/domain/model/relation/RelationType";

describe("Representation order", () => {
  it("keeps the trace list order when selecting a source tab", () => {
    const originalTrace = osModuleTrace();
    const trace = {
      ...originalTrace,
      representations: [...originalTrace.representations].reverse(),
    };
    const tab = buildTraceTabs(trace).find((traceTab) => traceTab.label === "Helper.jack")!;

    const representationIds = selectMainViewRepresentations(trace)
      .filter((representation) => belongsToTraceTab(representation, tab))
      .map((representation) => representation.id);

    expect(representationIds).toEqual(["BINARY", "HACK", "VM_0", "AST_0", "JACK_0"]);
  });
});

describe("Machine fragment tab ownership", () => {
  it("leaves shared provenance without an arbitrary owning tab", () => {
    // Arrange
    const compiledTrace = osModuleTrace();
    const vmFragmentIds = compiledTrace.representations
      .filter((representation) => representation.displayName === "VM")
      .map((representation) => representation.fragments[0].id);
    const trace = {
      ...compiledTrace,
      relations: [
        ...compiledTrace.relations,
        {
          id: "shared-machine-provenance",
          type: RelationType.MAPS_TO,
          sources: new Set(vmFragmentIds),
          targets: new Set([osFixtureFragments.callerHack]),
        },
      ],
    };

    // Act
    const tabKey = resolveFragmentTraceTabKey(
      osFixtureFragments.callerHack,
      buildTraceTabs(trace),
      buildGraphIndices(trace),
    );

    // Assert
    expect(tabKey).toBeUndefined();
  });

  it.each([
    { fragmentId: osFixtureFragments.libraryHack, expectedTabKey: undefined },
    { fragmentId: osFixtureFragments.libraryBinary, expectedTabKey: undefined },
    { fragmentId: osFixtureFragments.callerHack, expectedTabKey: "source:Helper.jack" },
    { fragmentId: osFixtureFragments.callerBinary, expectedTabKey: "source:Helper.jack" },
  ])("resolves $fragmentId to $expectedTabKey", ({ fragmentId, expectedTabKey }) => {
    // Arrange
    const trace = osModuleTrace();
    const graphIndices = buildGraphIndices(trace);

    // Act
    const tabKey = resolveFragmentTraceTabKey(fragmentId, buildTraceTabs(trace), graphIndices);

    // Assert
    expect(tabKey).toBe(expectedTabKey);
  });

  it.each([bootstrapFixtureFragments.stackHack, bootstrapFixtureFragments.stackBinary])(
    "keeps startup fragment %s without an owning tab",
    (fragmentId) => {
      const trace = bootstrapTrace();

      const tabKey = resolveFragmentTraceTabKey(
        fragmentId,
        buildTraceTabs(trace),
        buildGraphIndices(trace),
      );

      expect(tabKey).toBeUndefined();
    },
  );
});

describe("Project tabs", () => {
  it.each([
    { label: "Helper.jack", representationNames: ["Jack", "AST", "VM", "Hack", "Binary"] },
    { label: "Other.jack", representationNames: ["Jack", "AST", "VM", "Hack", "Binary"] },
  ])("selects only the representations belonging to $label", ({ label, representationNames }) => {
    // Arrange
    const trace = osModuleTrace();
    const tab = buildTraceTabs(trace).find((traceTab) => traceTab.label === label)!;

    // Act
    const selectedRepresentations = trace.representations.filter((representation) =>
      belongsToTraceTab(representation, tab),
    );

    // Assert
    expect(selectedRepresentations.map((representation) => representation.displayName)).toEqual(
      representationNames,
    );
  });

  it("builds tabs only for the two project files when a library is linked", () => {
    const tabs = buildTraceTabs(osModuleTrace());

    expect(tabs.map((tab) => tab.label)).toEqual(["Helper.jack", "Other.jack"]);
  });

  it("includes the shared machine output in both project tabs when startup is enabled", () => {
    const tabs = buildTraceTabs(bootstrapTrace());

    expect(tabs.map((tab) => tab.label)).toEqual(["Main.jack", "Sys.jack"]);
    for (const tab of tabs) {
      expect(tab.representations.map((representation) => representation.displayName)).toEqual([
        "Jack",
        "AST",
        "VM",
        "Hack",
        "Binary",
      ]);
    }
  });
});

describe("Main view optimization states", () => {
  it("selects final states by reference with producer-defined names", () => {
    const trace = optimizationStatesTrace();
    const customTrace = {
      ...trace,
      representations: trace.representations.map((representation, index) => ({
        ...representation,
        displayName: `CUSTOM_${index}`,
      })),
    };
    const mainTab = buildTraceTabs(customTrace).find((traceTab) => traceTab.label === "Main.jack")!;

    const visibleIds = selectMainViewRepresentations(customTrace)
      .filter((representation) => belongsToTraceTab(representation, mainTab))
      .map((representation) => representation.id);

    expect(visibleIds).toEqual([
      "JACK_0",
      "AST_0",
      "OPTIMIZED_AST_0_1",
      "OPTIMIZED_JACK_0_1",
      "VM_0",
      "HACK",
      "BINARY",
    ]);
  });

  it("keeps a representation not referenced by any optimization step", () => {
    const trace = optimizationStatesTrace();
    const traceWithoutHistory = {
      ...trace,
      relations: trace.relations.filter((relation) => relation.type !== RelationType.OPTIMIZED_TO),
      optimizationSteps: [],
    };
    const mainTab = buildTraceTabs(traceWithoutHistory).find(
      (traceTab) => traceTab.label === "Main.jack",
    )!;

    const visibleIds = selectMainViewRepresentations(traceWithoutHistory)
      .filter((representation) => belongsToTraceTab(representation, mainTab))
      .map((representation) => representation.id);

    expect(visibleIds).toContain("OPTIMIZED_AST_0");
  });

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
  ])("shows the final representations for $label", ({ label, expectedIds }) => {
    // Arrange
    const trace = optimizationStatesTrace();
    const tab = buildTraceTabs(trace).find((traceTab) => traceTab.label === label)!;

    // Act
    const mainViewRepresentations = selectMainViewRepresentations(trace).filter((representation) =>
      belongsToTraceTab(representation, tab),
    );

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
        (relation) => relation.id === secondStep.changeRelationId,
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
        trace.optimizationSteps[0].afterRepresentationIds[1],
      );
      expect(relatedFragments.fragments).toContain(finalFragmentId);
    },
  );
});
