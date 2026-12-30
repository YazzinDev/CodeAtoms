import { describe, expect, it } from "vitest";
import { deepTree } from "../../../fixtures/tree/largeTrees";
import { TreeContentDbDtoSchema } from "../../../../src/infrastructure/persistence/dto/RepresentationContentDbDto";
import { demoTraceFull } from "../../../fixtures/demo/demoTraceFull";
import { CompilationTraceDbDtoSchema } from "../../../../src/infrastructure/persistence/dto/CompilationTraceDbDto";
import { CompilationTraceDbMapper } from "../../../../src/infrastructure/persistence/mapper/CompilationTraceDbMapper";
import { WorkspaceDbMapper } from "../../../../src/infrastructure/persistence/mapper/WorkspaceDbMapper";
import compiledExampleTrace from "../../../fixtures/demo/compiledExample.trace.json";
import { deserializeCompilationTrace } from "../../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { RepresentationContentDbMapper } from "../../../../src/infrastructure/persistence/mapper/RepresentationContentDbMapper";
import { RepresentationContentApiMapper } from "../../../../src/infrastructure/contract/mapper/RepresentationContentApiMapper";

describe("Database trace mapping", () => {
  it("preserves a 10,000-deep subtree and its following sibling in a database record", () => {
    // Arrange
    const sibling = { fragmentId: "right", label: "Right", children: [] };
    const root = { fragmentId: "root", label: "Root", children: [deepTree(10_000), sibling] };

    // Act
    const stored = RepresentationContentDbMapper.treeContentToDbDto({ root });
    const parsed = TreeContentDbDtoSchema.parse(structuredClone(stored));
    const restored = RepresentationContentDbMapper.treeContentToDomain(parsed);

    // Assert
    expect(restored.root.children[1]).toEqual(sibling);
    expect(restored.root.children[1]).not.toBe(sibling);
    let node = restored.root.children[0];
    for (let depth = 0; depth < 10_000; depth++) {
      node = node.children[0];
    }
    expect(node.fragmentId).toBe("node_10000");
  });

  it("reads a nested tree from an existing workspace", () => {
    // Arrange
    const root = deepTree(2);
    const parsed = TreeContentDbDtoSchema.parse({ root });

    // Act
    const restored = RepresentationContentDbMapper.treeContentToDomain(parsed);

    // Assert
    expect(restored).toEqual({ root });
    expect(restored.root.children[0]).not.toBe(root.children[0]);
  });

  it.each([
    { scenario: "missing root", depths: [] },
    { scenario: "orphan", depths: [1] },
    { scenario: "second root", depths: [0, 0] },
    { scenario: "skipped parent", depths: [0, 2] },
  ])("rejects a stored tree with a $scenario", ({ depths }) => {
    // Arrange
    const nodes = depths.map((depth, index) => ({
      fragmentId: String(index),
      label: "Node",
      depth,
    }));

    // Act
    const parsed = TreeContentDbDtoSchema.safeParse({ nodes });

    // Assert
    expect(parsed.success).toBe(false);
  });

  it("rejects malformed children in stored trees", () => {
    const invalidChild = { fragmentId: "child", label: false, children: [] };
    const root = { fragmentId: "root", label: "Root", children: [invalidChild] };

    expect(TreeContentDbDtoSchema.safeParse({ root }).success).toBe(false);
  });

  it("restores a named trace containing older representation fields", () => {
    const savedTrace = CompilationTraceDbMapper.toDbDto(demoTraceFull);
    const savedTraceWithOlderFields = {
      ...savedTrace,
      representations: savedTrace.representations.map((representation) => ({
        ...representation,
        stage: "OLD_STAGE",
        sequenceNumber: 1,
      })),
    };

    const restored = CompilationTraceDbMapper.toDomain(
      CompilationTraceDbDtoSchema.parse(savedTraceWithOlderFields),
    );

    expect(restored).toEqual(demoTraceFull);
  });

  it("preserves line number mappings in API and database content", () => {
    const content = {
      text: "first\nsecond",
      fragmentTextMappings: [],
      lineNumberMappings: [{ fragmentId: "line-target", lineNumber: 2 }],
    };

    expect(
      RepresentationContentApiMapper.toDomain(RepresentationContentApiMapper.toApiDto(content)),
    ).toEqual(content);
    expect(
      RepresentationContentDbMapper.toDomain(RepresentationContentDbMapper.toDbDto(content)),
    ).toEqual(content);
  });

  it("rejects saved representations without display names", () => {
    const savedTrace = CompilationTraceDbMapper.toDbDto(demoTraceFull);
    const legacyTrace = {
      ...savedTrace,
      representations: savedTrace.representations.map((representation) => {
        const { displayName: _displayName, ...legacyRepresentation } = representation;
        return legacyRepresentation;
      }),
    };
    expect(CompilationTraceDbDtoSchema.safeParse(legacyTrace).success).toBe(false);
  });

  it("preserves an unfamiliar syntax identifier through database records", () => {
    const trace = {
      ...demoTraceFull,
      representations: demoTraceFull.representations.map((representation) => ({
        ...representation,
        content:
          "text" in representation.content
            ? { ...representation.content, syntax: "pascal" }
            : representation.content,
      })),
    };

    const storedTrace = CompilationTraceDbMapper.toDbDto(trace);
    const restoredTrace = CompilationTraceDbMapper.toDomain(
      CompilationTraceDbDtoSchema.parse(storedTrace),
    );

    expect(restoredTrace).toEqual(trace);
  });

  it("restores saved text content without a syntax identifier", () => {
    const savedTrace = CompilationTraceDbMapper.toDbDto(demoTraceFull);
    const savedTraceWithoutSyntax = {
      ...savedTrace,
      representations: savedTrace.representations.map((representation) => {
        if (!("text" in representation.content)) {
          return representation;
        }
        const { syntax: _syntax, ...textContent } = representation.content;
        return { ...representation, content: textContent };
      }),
    };

    const restored = CompilationTraceDbMapper.toDomain(
      CompilationTraceDbDtoSchema.parse(savedTraceWithoutSyntax),
    );

    expect(
      restored.representations.every(
        (representation) =>
          !("text" in representation.content) || representation.content.syntax === undefined,
      ),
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
    const savedTrace = {
      trace: CompilationTraceDbMapper.toDbDto(
        deserializeCompilationTrace(JSON.stringify(compiledExampleTrace)),
      ),
    };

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
