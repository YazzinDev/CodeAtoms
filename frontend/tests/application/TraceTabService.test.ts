import { describe, expect, it } from "vitest";
import osResponse from "../fixtures/live-compilation/os-standalone/response.json";
import bootstrapResponse from "../fixtures/live-compilation/bootstrap/response.json";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildTraceTabs, belongsToTraceTab } from "../../src/application/services/TraceTabService";
import { resolveRepresentationFragments } from "../../src/application/services/TraceFocusService";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";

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
    ).toEqual(["JACK", "AST", "OPTIMIZED_AST", "OPTIMIZED_JACK", "VM", "HACK", "BINARY"]);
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
