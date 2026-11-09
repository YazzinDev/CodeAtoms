import { describe, expect, it } from "vitest";
import { demoTraceFull } from "../../../../src/infrastructure/demo/demoTraceFull";
import { CompilationTraceDbDtoSchema } from "../../../../src/infrastructure/persistence/dto/CompilationTraceDbDto";
import { CompilationTraceDbMapper } from "../../../../src/infrastructure/persistence/mapper/CompilationTraceDbMapper";
import { WorkspaceDbMapper } from "../../../../src/infrastructure/persistence/mapper/WorkspaceDbMapper";
import compiledExampleTrace from "../../../../src/infrastructure/demo/compiledExample.trace.json";

describe("Database trace mapping", () => {
  it("restores traces saved before representation names were introduced", () => {
    const savedTrace = CompilationTraceDbMapper.toDbDto(demoTraceFull);
    const legacyTrace = {
      ...savedTrace,
      representations: savedTrace.representations.map((representation) => {
        const legacyRepresentation = { ...representation };
        delete legacyRepresentation.displayName;
        return legacyRepresentation;
      }),
    };
    const restored = CompilationTraceDbMapper.toDomain(
      CompilationTraceDbDtoSchema.parse(legacyTrace),
    );
    expect(restored.representations.map((representation) => representation.stage)).toEqual(
      demoTraceFull.representations.map((representation) => representation.stage),
    );
    expect(
      restored.representations.every((representation) => representation.displayName === undefined),
    ).toBe(true);
  });

  it("stores only declared representation fields", () => {
    // Arrange
    const traceWithDisplayState = {
      ...demoTraceFull,
      representations: demoTraceFull.representations.map((representation) => ({
        ...representation,
        isExpanded: true,
      })),
    };

    // Act
    const storedTrace = CompilationTraceDbMapper.toDbDto(traceWithDisplayState);

    // Assert
    expect(storedTrace.representations).toHaveLength(demoTraceFull.representations.length);
    for (const representation of storedTrace.representations) {
      expect(representation).not.toHaveProperty("isExpanded");
    }
  });

  it("preserves text, trees and relation sets through database records", () => {
    // Arrange
    const originalTrace = structuredClone(demoTraceFull);

    // Act
    const storedTrace = CompilationTraceDbMapper.toDbDto(originalTrace);
    const validatedTrace = CompilationTraceDbDtoSchema.parse(structuredClone(storedTrace));
    const restoredTrace = CompilationTraceDbMapper.toDomain(validatedTrace);

    // Assert
    for (const relation of storedTrace.relations) {
      expect(relation.sources).toBeInstanceOf(Array);
      expect(relation.targets).toBeInstanceOf(Array);
    }
    expect(originalTrace).toEqual(demoTraceFull);
    expect(restoredTrace).toEqual(demoTraceFull);
  });

  it("restores the saved compilation trace with its optimization steps and relation endpoints", () => {
    // Arrange
    const savedProject = { sources: [], selectedOptimizationRules: [] };
    const savedTrace = { trace: structuredClone(compiledExampleTrace) };

    // Act
    const restored = WorkspaceDbMapper.toDomain(savedProject, savedTrace);

    // Assert
    expect(restored.workspace?.trace?.optimizationSteps).toEqual(
      compiledExampleTrace.optimizationSteps,
    );
    expect(restored.workspace?.trace?.optimizationSteps.length).toBeGreaterThan(0);
    expect(restored.workspace?.trace?.relations).toContainEqual({
      id: "R_0",
      type: "CONTAINS",
      sources: new Set(["J_0"]),
      targets: new Set(["J_1"]),
    });
  });
});
