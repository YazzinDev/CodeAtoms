import { describe, expect, it } from "vitest";
import { demoTraceFull } from "../../src/infrastructure/demo/demoTraceFull";
import { CompilationTraceDbDtoSchema } from "../../src/infrastructure/persistence/dto/CompilationTraceDbDto";
import { CompilationTraceDbMapper } from "../../src/infrastructure/persistence/mapper/CompilationTraceDbMapper";
import { WorkspaceDbMapper } from "../../src/infrastructure/persistence/mapper/WorkspaceDbMapper";
import versionOneTrace from "../../src/infrastructure/demo/compiledExample.trace.json";

describe("Database trace mapping", () => {
  it("stores only declared representation fields", () => {
    const traceWithDisplayState = {
      ...demoTraceFull,
      representations: demoTraceFull.representations.map((representation) => ({
        ...representation,
        isExpanded: true,
      })),
    };
    const storedTrace = CompilationTraceDbMapper.toDto(traceWithDisplayState);
    expect(storedTrace.representations).toHaveLength(demoTraceFull.representations.length);
    for (const representation of storedTrace.representations) {
      expect(representation).not.toHaveProperty("isExpanded");
    }
  });

  it("preserves text, trees and relation sets through database records", () => {
    const storedTrace = CompilationTraceDbMapper.toDto(demoTraceFull);
    expect(storedTrace.relations.every((relation) => Array.isArray(relation.sources))).toBe(true);
    const validatedTrace = CompilationTraceDbDtoSchema.parse(structuredClone(storedTrace));
    expect(CompilationTraceDbMapper.toDomain(validatedTrace)).toEqual(demoTraceFull);
  });

  it("restores the version-one trace shape including its optimization history", () => {
    const restored = WorkspaceDbMapper.toDomain(
      { sources: [], selectedOptimizationRules: [] },
      { trace: versionOneTrace },
    );
    expect(restored.warning).toBeNull();
    expect(restored.workspace?.trace?.optimizationSteps).toEqual(versionOneTrace.optimizationSteps);
    expect(restored.workspace?.trace?.optimizationSteps.length).toBeGreaterThan(0);
    expect(restored.workspace?.trace?.relations[0]?.sources).toBeInstanceOf(Set);
  });
});
