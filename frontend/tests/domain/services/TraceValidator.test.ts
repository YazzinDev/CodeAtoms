import { describe, expect, it } from "vitest";
import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import { FragmentType } from "../../../src/domain/model/fragment/FragmentType";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import { Stage } from "../../../src/domain/model/representation/Stage";
import {
  checkCompilationTrace,
  TraceValidationException,
  validateCompilationTrace,
  ValidationErrorCode,
} from "../../../src/domain/services/TraceValidator";
import { demoTrace } from "../../../src/infrastructure/demo/demoTrace";
import { demoTraceFull } from "../../../src/infrastructure/demo/demoTraceFull";
import { GraphTestData } from "../fixtures/GraphTestData";

describe("TraceValidator", () => {
  describe("Valid traces", () => {
    it("validates demoTrace successfully", () => {
      const result = checkCompilationTrace(demoTrace);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(() => validateCompilationTrace(demoTrace)).not.toThrow();
    });

    it("validates demoTraceFull successfully", () => {
      const result = checkCompilationTrace(demoTraceFull);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(() => validateCompilationTrace(demoTraceFull)).not.toThrow();
    });

    it("validates GraphTestData traces including dead-code elimination", () => {
      const eliminationTrace = GraphTestData.createEliminationTrace();
      const result = checkCompilationTrace(eliminationTrace);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe("Identity and Uniqueness rules", () => {
    it("detects duplicate representation IDs", () => {
      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations: [
          {
            id: "REP_DUPLICATE",
            stage: Stage.JACK,
            sequenceNumber: 0,
            content: { text: "var x;", fragmentMappings: [] },
            fragments: [],
          },
          {
            id: "REP_DUPLICATE",
            stage: Stage.VM,
            sequenceNumber: 1,
            content: { text: "push local 0", fragmentMappings: [] },
            fragments: [],
          },
        ],
        relations: [],
      };

      const result = checkCompilationTrace(trace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some(
          (error) => error.code === ValidationErrorCode.DUPLICATE_REPRESENTATION_ID,
        ),
      ).toBe(true);
    });

    it("detects duplicate fragment IDs across representations", () => {
      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations: [
          {
            id: "REP_1",
            stage: Stage.JACK,
            sequenceNumber: 0,
            content: { text: "x", fragmentMappings: [] },
            fragments: [{ id: "SHARED_ID", type: FragmentType.VARIABLE_REFERENCE }],
          },
          {
            id: "REP_2",
            stage: Stage.VM,
            sequenceNumber: 1,
            content: { text: "x", fragmentMappings: [] },
            fragments: [{ id: "SHARED_ID", type: FragmentType.VARIABLE_REFERENCE }],
          },
        ],
        relations: [],
      };

      const result = checkCompilationTrace(trace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some((error) => error.code === ValidationErrorCode.DUPLICATE_FRAGMENT_ID),
      ).toBe(true);
    });

    it("detects duplicate relation IDs", () => {
      const baseTrace = GraphTestData.createBaseTrace();
      const traceWithDuplicateRelation: CompilationTrace = {
        ...baseTrace,
        relations: [
          ...baseTrace.relations,
          {
            id: baseTrace.relations[0].id,
            type: RelationType.MAPS_TO,
            sources: new Set<FragmentId>(["J_EXPR"]),
            targets: new Set<FragmentId>(["A_EXPR"]),
          },
        ],
      };

      const result = checkCompilationTrace(traceWithDuplicateRelation);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some((error) => error.code === ValidationErrorCode.DUPLICATE_RELATION_ID),
      ).toBe(true);
    });
  });

  describe("Structural Containment rules", () => {
    it("rejects CONTAINS relation with multiple sources", () => {
      const baseTrace = GraphTestData.createBaseTrace();
      const invalidTrace: CompilationTrace = {
        ...baseTrace,
        relations: [
          {
            id: "R_INVALID_CONTAINS",
            type: RelationType.CONTAINS,
            sources: new Set<FragmentId>(["J_EXPR", "J_LEFT"]),
            targets: new Set<FragmentId>(["J_RIGHT"]),
          },
        ],
      };

      const result = checkCompilationTrace(invalidTrace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some(
          (error) => error.code === ValidationErrorCode.INVALID_CONTAINS_SOURCE_COUNT,
        ),
      ).toBe(true);
    });

    it("rejects CONTAINS relation with zero targets", () => {
      const baseTrace = GraphTestData.createBaseTrace();
      const invalidTrace: CompilationTrace = {
        ...baseTrace,
        relations: [
          {
            id: "R_EMPTY_CONTAINS",
            type: RelationType.CONTAINS,
            sources: new Set<FragmentId>(["J_EXPR"]),
            targets: new Set<FragmentId>(),
          },
        ],
      };

      const result = checkCompilationTrace(invalidTrace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some(
          (error) => error.code === ValidationErrorCode.INVALID_CONTAINS_TARGET_COUNT,
        ),
      ).toBe(true);
    });

    it("enforces single-parent rule in containment hierarchy", () => {
      const baseTrace = GraphTestData.createBaseTrace();
      const invalidTrace: CompilationTrace = {
        ...baseTrace,
        relations: [
          {
            id: "R_PARENT_1",
            type: RelationType.CONTAINS,
            sources: new Set<FragmentId>(["J_EXPR"]),
            targets: new Set<FragmentId>(["J_LEFT"]),
          },
          {
            id: "R_PARENT_2",
            type: RelationType.CONTAINS,
            sources: new Set<FragmentId>(["J_OP"]),
            targets: new Set<FragmentId>(["J_LEFT"]),
          },
        ],
      };

      const result = checkCompilationTrace(invalidTrace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some((error) => error.code === ValidationErrorCode.MULTIPLE_CONTAINS_PARENTS),
      ).toBe(true);
    });

    it("rejects cross-representation CONTAINS relations", () => {
      const baseTrace = GraphTestData.createBaseTrace();
      const invalidTrace: CompilationTrace = {
        ...baseTrace,
        relations: [
          {
            id: "R_CROSS_CONTAINS",
            type: RelationType.CONTAINS,
            sources: new Set<FragmentId>(["J_EXPR"]),
            targets: new Set<FragmentId>(["A_LEFT"]),
          },
        ],
      };

      const result = checkCompilationTrace(invalidTrace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some(
          (error) => error.code === ValidationErrorCode.CROSS_REPRESENTATION_CONTAINS,
        ),
      ).toBe(true);
    });

    it("detects cyclic containment hierarchies", () => {
      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations: [
          {
            id: "REP_CYCLE",
            stage: Stage.JACK,
            sequenceNumber: 0,
            content: { text: "abc", fragmentMappings: [] },
            fragments: [
              { id: "NODE_A", type: FragmentType.STATEMENT_BLOCK_NODE },
              { id: "NODE_B", type: FragmentType.STATEMENT_BLOCK_NODE },
            ],
          },
        ],
        relations: [
          {
            id: "R_A_CONTAINS_B",
            type: RelationType.CONTAINS,
            sources: new Set<FragmentId>(["NODE_A"]),
            targets: new Set<FragmentId>(["NODE_B"]),
          },
          {
            id: "R_B_CONTAINS_A",
            type: RelationType.CONTAINS,
            sources: new Set<FragmentId>(["NODE_B"]),
            targets: new Set<FragmentId>(["NODE_A"]),
          },
        ],
      };

      const result = checkCompilationTrace(trace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some(
          (error) => error.code === ValidationErrorCode.CYCLIC_CONTAINMENT_HIERARCHY,
        ),
      ).toBe(true);
    });
  });

  describe("Transformational and Semantic Relation rules", () => {
    it("rejects relations with empty sources", () => {
      const baseTrace = GraphTestData.createBaseTrace();
      const invalidTrace: CompilationTrace = {
        ...baseTrace,
        relations: [
          {
            id: "R_NO_SOURCES",
            type: RelationType.MAPS_TO,
            sources: new Set<FragmentId>(),
            targets: new Set<FragmentId>(["A_EXPR"]),
          },
        ],
      };

      const result = checkCompilationTrace(invalidTrace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some((error) => error.code === ValidationErrorCode.EMPTY_RELATION_SOURCES),
      ).toBe(true);
    });

    it("rejects non-elimination relations with empty targets", () => {
      const baseTrace = GraphTestData.createBaseTrace();
      const invalidTrace: CompilationTrace = {
        ...baseTrace,
        relations: [
          {
            id: "R_NO_TARGETS",
            type: RelationType.MAPS_TO,
            sources: new Set<FragmentId>(["J_EXPR"]),
            targets: new Set<FragmentId>(),
          },
        ],
      };

      const result = checkCompilationTrace(invalidTrace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some((error) => error.code === ValidationErrorCode.EMPTY_RELATION_TARGETS),
      ).toBe(true);
    });

    it("rejects self-transformations within the same representation", () => {
      const baseTrace = GraphTestData.createBaseTrace();
      const invalidTrace: CompilationTrace = {
        ...baseTrace,
        relations: [
          {
            id: "R_SELF_MAPS",
            type: RelationType.MAPS_TO,
            sources: new Set<FragmentId>(["J_LEFT"]),
            targets: new Set<FragmentId>(["J_RIGHT"]),
          },
        ],
      };

      const result = checkCompilationTrace(invalidTrace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some((error) => error.code === ValidationErrorCode.SELF_TRANSFORMATION),
      ).toBe(true);
    });

    it("rejects undeclared relation sources and targets", () => {
      const baseTrace = GraphTestData.createBaseTrace();
      const invalidTrace: CompilationTrace = {
        ...baseTrace,
        relations: [
          {
            id: "R_UNKNOWN_IDS",
            type: RelationType.MAPS_TO,
            sources: new Set<FragmentId>(["NON_EXISTENT_SOURCE"]),
            targets: new Set<FragmentId>(["NON_EXISTENT_TARGET"]),
          },
        ],
      };

      const result = checkCompilationTrace(invalidTrace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some((error) => error.code === ValidationErrorCode.UNKNOWN_RELATION_SOURCE),
      ).toBe(true);
      expect(
        result.errors.some((error) => error.code === ValidationErrorCode.UNKNOWN_RELATION_TARGET),
      ).toBe(true);
    });
  });

  describe("Content and Scope Integrity rules", () => {
    it("detects text mappings referencing undeclared fragments", () => {
      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations: [
          {
            id: "REP_TEXT",
            stage: Stage.JACK,
            sequenceNumber: 0,
            content: {
              text: "let x = 1;",
              fragmentMappings: [
                { fragmentId: "UNDECLARED_ID", ranges: [{ startOffset: 0, endOffset: 3 }] },
              ],
            },
            fragments: [{ id: "DECLARED_ID", type: FragmentType.LET_STATEMENT }],
          },
        ],
        relations: [],
      };

      const result = checkCompilationTrace(trace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some(
          (error) => error.code === ValidationErrorCode.FRAGMENT_NOT_IN_REPRESENTATION,
        ),
      ).toBe(true);
    });

    it("detects invalid text ranges (negative, inverted, or out-of-bounds)", () => {
      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations: [
          {
            id: "REP_TEXT",
            stage: Stage.JACK,
            sequenceNumber: 0,
            content: {
              text: "abc",
              fragmentMappings: [
                { fragmentId: "F1", ranges: [{ startOffset: -1, endOffset: 2 }] },
                { fragmentId: "F2", ranges: [{ startOffset: 2, endOffset: 1 }] },
                { fragmentId: "F3", ranges: [{ startOffset: 0, endOffset: 5 }] },
              ],
            },
            fragments: [
              { id: "F1", type: FragmentType.LET_STATEMENT },
              { id: "F2", type: FragmentType.LET_STATEMENT },
              { id: "F3", type: FragmentType.LET_STATEMENT },
            ],
          },
        ],
        relations: [],
      };

      const result = checkCompilationTrace(trace);
      expect(result.isValid).toBe(false);
      const rangeErrors = result.errors.filter(
        (error) => error.code === ValidationErrorCode.INVALID_TEXT_RANGE,
      );
      expect(rangeErrors).toHaveLength(3);
    });

    it("detects tree nodes not declared in representation fragments", () => {
      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations: [
          {
            id: "REP_TREE",
            stage: Stage.AST,
            sequenceNumber: 0,
            content: {
              roots: [
                {
                  fragmentId: "UNDECLARED_ROOT",
                  label: "Root",
                  children: [],
                },
              ],
            },
            fragments: [],
          },
        ],
        relations: [],
      };

      const result = checkCompilationTrace(trace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some(
          (error) => error.code === ValidationErrorCode.TREE_NODE_NOT_IN_FRAGMENTS,
        ),
      ).toBe(true);
    });

    it("detects cyclic tree node hierarchies", () => {
      const cyclicChild = {
        fragmentId: "CYCLE_CHILD",
        label: "Child",
        children: [] as any[],
      };
      const cyclicParent = {
        fragmentId: "CYCLE_PARENT",
        label: "Parent",
        children: [cyclicChild],
      };
      cyclicChild.children.push(cyclicParent);

      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations: [
          {
            id: "REP_TREE",
            stage: Stage.AST,
            sequenceNumber: 0,
            content: {
              roots: [cyclicParent],
            },
            fragments: [
              { id: "CYCLE_PARENT", type: FragmentType.STATEMENT_BLOCK_NODE },
              { id: "CYCLE_CHILD", type: FragmentType.STATEMENT_BLOCK_NODE },
            ],
          },
        ],
        relations: [],
      };

      const result = checkCompilationTrace(trace);
      expect(result.isValid).toBe(false);
      expect(
        result.errors.some(
          (error) => error.code === ValidationErrorCode.CYCLIC_TREE_NODE_HIERARCHY,
        ),
      ).toBe(true);
    });
  });

  describe("Exception throwing enforcement", () => {
    it("throws TraceValidationException with aggregated error messages", () => {
      const invalidTrace: CompilationTrace = {
        optimizationSteps: [],
        representations: [],
        relations: [
          {
            id: "R_BAD",
            type: RelationType.MAPS_TO,
            sources: new Set<FragmentId>(),
            targets: new Set<FragmentId>(),
          },
        ],
      };

      expect(() => validateCompilationTrace(invalidTrace)).toThrow(TraceValidationException);
      try {
        validateCompilationTrace(invalidTrace);
      } catch (exception) {
        expect(exception).toBeInstanceOf(TraceValidationException);
        const typedException = exception as TraceValidationException;
        expect(typedException.errors.length).toBeGreaterThan(0);
        expect(typedException.message).toContain("CompilationTrace validation failed");
      }
    });
  });
});
