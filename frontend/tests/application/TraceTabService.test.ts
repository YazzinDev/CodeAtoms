import { describe, expect, it } from "vitest";
import osResponse from "../fixtures/live-compilation/os-standalone/response.json";
import bootstrapResponse from "../fixtures/live-compilation/bootstrap/response.json";
import optimizationResponse from "../fixtures/live-compilation/optimization-states/response.json";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import {
  buildTraceTabs,
  belongsToTraceTab,
  selectMainViewRepresentations,
} from "../../src/application/services/TraceTabService";
import { resolveRepresentationFragments } from "../../src/application/services/TraceFocusService";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../src/domain/services/GraphTraversal";

describe("OS and bootstrap tabs", () => {
  const trace = deserializeCompilationTrace(JSON.stringify(osResponse.trace));
  const tabs = buildTraceTabs(trace);

  it("keeps the required Math module out of the project's representation window", () => {
    const projectTab = tabs.find((traceTab) => traceTab.label === "Helper.jack")!;
    const mathTab = tabs.find((traceTab) => traceTab.label === "Math (OS)")!;
    expect(
      trace.representations
        .filter((representation) => belongsToTraceTab(representation, projectTab))
        .map((representation) => representation.stage),
    ).toEqual(["JACK", "AST", "VM", "HACK", "BINARY"]);
    expect(
      trace.representations
        .filter((representation) => belongsToTraceTab(representation, mathTab))
        .map((representation) => representation.stage),
    ).toEqual(["VM", "HACK", "BINARY"]);
    expect(mathTab.representations[0].sourceFile).toBeUndefined();
  });

  it("focuses the OS binary instructions separately from the caller's instructions", () => {
    const graphIndices = buildGraphIndices(trace);
    const projectTab = tabs.find((traceTab) => traceTab.label === "Helper.jack")!;
    const mathTab = tabs.find((traceTab) => traceTab.label === "Math (OS)")!;
    const projectFragments = resolveRepresentationFragments(
      projectTab.representations,
      graphIndices,
    );
    const mathFragments = resolveRepresentationFragments(mathTab.representations, graphIndices);
    const mathBinary = [...mathFragments].filter(
      (fragmentId) => graphIndices.representationByFragmentId.get(fragmentId)?.stage === "BINARY",
    );
    expect(mathBinary.length).toBeGreaterThan(0);
    expect(mathBinary.some((fragmentId) => projectFragments.has(fragmentId))).toBe(false);
  });

  it("gives bootstrap its own VM view without inventing JACK or AST data", () => {
    const compilation = deserializeCompilationTrace(JSON.stringify(bootstrapResponse.trace));
    const startupTab = buildTraceTabs(compilation).find(
      (traceTab) => traceTab.label === "Bootstrap",
    )!;
    expect(
      compilation.representations
        .filter((representation) => belongsToTraceTab(representation, startupTab))
        .map((representation) => representation.stage),
    ).toEqual(["VM", "HACK", "BINARY"]);
  });
});

describe("Main view optimization states", () => {
  const trace = deserializeCompilationTrace(JSON.stringify(optimizationResponse.trace));
  const tabs = buildTraceTabs(trace);

  it("shows the final pair for the optimized class and no pair for the unchanged class", () => {
    const optimizedTab = tabs.find((traceTab) => traceTab.label === "Main.jack")!;
    const unchangedTab = tabs.find((traceTab) => traceTab.label === "Helper.jack")!;
    const mainViewIds = selectMainViewRepresentations(trace, optimizedTab).map(
      (representation) => representation.id,
    );
    expect(mainViewIds).toEqual([
      "JACK_0",
      "AST_0",
      "OPTIMIZED_AST_0_1",
      "OPTIMIZED_JACK_0_1",
      "VM_0",
      "HACK",
      "BINARY",
    ]);
    expect(
      selectMainViewRepresentations(trace, unchangedTab).map((representation) => representation.id),
    ).toEqual(["JACK_1", "AST_1", "VM_1", "HACK", "BINARY"]);
  });

  it("keeps hidden intermediate states available for graph navigation", () => {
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
    const originalFragmentId = [...originalMapping.sources][0];
    expect(graphIndices.representationByFragmentId.get(intermediateFragmentId)?.id).toBe(
      trace.optimizationSteps[0].afterAst,
    );
    expect(
      traverseRepresentationsBreadthFirst(intermediateFragmentId, graphIndices).fragments,
    ).toContain(finalFragmentId);
    expect(
      traverseRepresentationsBreadthFirst(originalFragmentId, graphIndices).fragments,
    ).toContain(finalFragmentId);
  });
});
