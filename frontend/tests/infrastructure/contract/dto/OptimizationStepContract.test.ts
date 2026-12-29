import { describe, expect, it } from "vitest";
import { AstFragmentType } from "../../../../src/domain/model/fragment/AstFragmentType";
import {
  OptimizationRule,
  type OptimizationStep,
} from "../../../../src/domain/model/compilation/OptimizationStep";
import type { CompilationTrace } from "../../../../src/domain/model/compilation/CompilationTrace";
import { RelationType } from "../../../../src/domain/model/relation/RelationType";
import { checkCompilationTrace } from "../../../../src/domain/services/TraceValidator";
import { CompilationTraceApiDtoSchema } from "../../../../src/infrastructure/contract/dto/CompilationTraceApiDto";
import { CompilationTraceApiMapper } from "../../../../src/infrastructure/contract/mapper/CompilationTraceApiMapper";
import {
  deserializeCompilationTrace,
  serializeCompilationTrace,
} from "../../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { optimizationStatesTrace } from "../../../fixtures/live-compilation/compilationTraces";

const step: OptimizationStep = {
  rule: OptimizationRule.CONSTANT_FOLDING,
  explanation: "Evaluate constant operands.",
  sourceFile: "Main.jack",
  beforeRepresentationIds: ["JACK_0", "AST_0"],
  afterRepresentationIds: ["OPTIMIZED_JACK_0", "OPTIMIZED_AST_0"],
  changeRelationId: "R_0",
};

/** Creates the four representations for one real fragment replacement. */
function traceWithOptimization(): CompilationTrace {
  return {
    representations: [
      {
        id: "JACK_0",
        displayName: "Jack",
        sources: ["Main.jack"],
        content: { text: "", lineNumberMappings: [], fragmentTextMappings: [] },
        fragments: [],
      },
      {
        id: "AST_0",
        displayName: "AST",
        sources: ["Main.jack"],
        content: { root: { fragmentId: "A_0", label: "before", children: [] } },
        fragments: [{ id: "A_0", type: AstFragmentType.INTEGER_CONSTANT_NODE }],
      },
      {
        id: "OPTIMIZED_AST_0",
        displayName: "Optimized AST",
        sources: ["Main.jack"],
        content: { root: { fragmentId: "A_1", label: "after", children: [] } },
        fragments: [{ id: "A_1", type: AstFragmentType.INTEGER_CONSTANT_NODE }],
      },
      {
        id: "OPTIMIZED_JACK_0",
        displayName: "Optimized Jack",
        sources: ["Main.jack"],
        content: { text: "", lineNumberMappings: [], fragmentTextMappings: [] },
        fragments: [],
      },
    ],
    relations: [
      {
        id: "R_0",
        type: RelationType.OPTIMIZED_TO,
        sources: new Set(["A_0"]),
        targets: new Set(["A_1"]),
      },
    ],
    optimizationSteps: [{ ...step }],
  };
}

describe("Optimization step contract", () => {
  it("accepts different numbers of views with producer-defined names", () => {
    const trace = traceWithOptimization();
    const additionalView = {
      ...trace.representations[0],
      id: "BEFORE_EXTRA",
      displayName: "CUSTOM_TEXT",
    };
    const genericTrace = {
      ...trace,
      representations: [
        ...trace.representations.map((representation, index) => ({
          ...representation,
          displayName: `CUSTOM_${index}`,
        })),
        additionalView,
      ],
      optimizationSteps: [
        {
          ...trace.optimizationSteps[0],
          beforeRepresentationIds: ["JACK_0", "AST_0", additionalView.id],
          afterRepresentationIds: ["OPTIMIZED_AST_0"],
        },
      ],
    };

    const validation = checkCompilationTrace(genericTrace);
    const restored = deserializeCompilationTrace(serializeCompilationTrace(genericTrace));

    expect(validation).toMatchObject({ isValid: true, errors: [] });
    expect(restored.optimizationSteps).toEqual(genericTrace.optimizationSteps);
  });

  it("accepts consecutive states even when their representation order changes", () => {
    const trace = optimizationStatesTrace();
    const secondStep = trace.optimizationSteps[1];
    const reorderedTrace = {
      ...trace,
      optimizationSteps: [
        trace.optimizationSteps[0],
        {
          ...secondStep,
          beforeRepresentationIds: [...secondStep.beforeRepresentationIds].reverse(),
        },
      ],
    };

    const validation = checkCompilationTrace(reorderedTrace);

    expect(validation).toMatchObject({ isValid: true, errors: [] });
  });

  it("round trips the rule, state references and relation through the serializer", () => {
    // Arrange
    const trace = traceWithOptimization();

    // Act
    const dto = CompilationTraceApiDtoSchema.parse(CompilationTraceApiMapper.toApiDto(trace));
    const restored = deserializeCompilationTrace(serializeCompilationTrace(trace));

    // Assert
    expect(dto.optimizationSteps).toEqual([step]);
    expect(restored).toEqual(trace);
  });

  it("loads an insertion whose targets belong to the after state", () => {
    // Arrange
    const trace = traceWithOptimization();
    const insertionTrace = {
      ...trace,
      relations: [{ ...trace.relations[0], sources: new Set<string>() }],
    };

    // Act
    const restoredTrace = deserializeCompilationTrace(serializeCompilationTrace(insertionTrace));

    // Assert
    expect(restoredTrace).toEqual(insertionTrace);
  });

  it("rejects an optimization relation with no endpoints", () => {
    // Arrange
    const trace = traceWithOptimization();
    const emptyRelation = {
      ...trace.relations[0],
      sources: new Set<string>(),
      targets: new Set<string>(),
    };

    // Act
    const validation = checkCompilationTrace({ ...trace, relations: [emptyRelation] });

    // Assert
    expect(validation.errors).toEqual([
      expect.objectContaining({
        code: "EMPTY_OPTIMIZATION_RELATION",
        entityId: step.changeRelationId,
      }),
    ]);
  });

  it("accepts empty targets for a removal", () => {
    // Arrange
    const trace = traceWithOptimization();
    const removal = {
      ...trace,
      relations: [{ ...trace.relations[0], targets: new Set<string>() }],
    };

    // Act
    const validation = checkCompilationTrace(removal);

    // Assert
    expect(validation).toMatchObject({ isValid: true, errors: [] });
  });

  it("accepts a transformation with multiple replacement fragments", () => {
    // Arrange
    const trace = traceWithOptimization();
    const afterAst = trace.representations[2];
    const expandedAst = {
      ...afterAst,
      content: {
        root: {
          fragmentId: "A_BLOCK",
          label: "Statements",
          children: [
            { fragmentId: "A_1", label: "first", children: [] },
            { fragmentId: "A_2", label: "second", children: [] },
          ],
        },
      },
      fragments: [
        ...afterAst.fragments,
        { id: "A_BLOCK", type: AstFragmentType.STATEMENT_BLOCK_NODE },
        { id: "A_2", type: AstFragmentType.INTEGER_CONSTANT_NODE },
      ],
    };
    const expandedTrace = {
      ...trace,
      representations: [
        trace.representations[0],
        trace.representations[1],
        expandedAst,
        trace.representations[3],
      ],
      relations: [
        { ...trace.relations[0], targets: new Set(["A_1", "A_2"]) },
        {
          id: "BLOCK_CONTAINS",
          type: RelationType.CONTAINS,
          sources: new Set(["A_BLOCK"]),
          targets: new Set(["A_1", "A_2"]),
        },
      ],
    };

    // Act
    const validation = checkCompilationTrace(expandedTrace);

    // Assert
    expect(validation).toMatchObject({ isValid: true, errors: [] });
  });

  it.each([
    { scenario: "foreign source file", override: { sourceFile: "Other.jack" } },
    { scenario: "missing relation", override: { changeRelationId: "missing" } },
    { scenario: "unknown representation", override: { beforeRepresentationIds: ["missing"] } },
    {
      scenario: "duplicate representation",
      override: { beforeRepresentationIds: ["AST_0", "AST_0"] },
    },
    {
      scenario: "after states without the relation target",
      override: { afterRepresentationIds: ["AST_0"] },
    },
  ])("rejects a step with $scenario", ({ override }) => {
    // Arrange
    const trace = { ...traceWithOptimization(), optimizationSteps: [{ ...step, ...override }] };

    // Act
    const validation = checkCompilationTrace(trace);

    // Assert
    expect(validation.errors.map((error) => error.code)).toContain("INVALID_OPTIMIZATION_STEP");
  });

  it("rejects a step with an empty before list", () => {
    const trace = traceWithOptimization();
    const dto = CompilationTraceApiMapper.toApiDto(trace);
    const invalid = {
      ...dto,
      optimizationSteps: [{ ...dto.optimizationSteps[0], beforeRepresentationIds: [] }],
    };

    const parsed = CompilationTraceApiDtoSchema.safeParse(invalid);

    expect(parsed.success).toBe(false);
  });

  it.each([
    { endpoint: "sources", fragment: "A_1" },
    { endpoint: "targets", fragment: "A_0" },
  ])("rejects $endpoint from the wrong AST state", ({ endpoint, fragment }) => {
    // Arrange
    const trace = traceWithOptimization();
    const invalid = {
      ...trace,
      relations: [{ ...trace.relations[0], [endpoint]: new Set([fragment]) }],
    };

    // Act
    const validation = checkCompilationTrace(invalid);

    // Assert
    expect(validation.errors.map((error) => error.code)).toContain("INVALID_OPTIMIZATION_STEP");
  });

  it("requires the history property on the wire", () => {
    // Arrange
    const dto = CompilationTraceApiMapper.toApiDto(traceWithOptimization());
    const missingHistory = { representations: dto.representations, relations: dto.relations };

    // Act
    const parsed = CompilationTraceApiDtoSchema.safeParse(missingHistory);

    // Assert
    expect(parsed.success).toBe(false);
  });

  it("rejects unknown optimization rules on the wire", () => {
    // Arrange
    const dto = CompilationTraceApiMapper.toApiDto(traceWithOptimization());
    const unknownRule = { ...dto, optimizationSteps: [{ ...step, rule: "UNKNOWN" }] };

    // Act
    const parsed = CompilationTraceApiDtoSchema.safeParse(unknownRule);

    // Assert
    expect(parsed.success).toBe(false);
  });

  it("requires a history step for optimization relations", () => {
    // Arrange
    const trace = { ...traceWithOptimization(), optimizationSteps: [] };

    // Act
    const validation = checkCompilationTrace(trace);

    // Assert
    expect(validation.errors.map((error) => error.code)).toContain("INVALID_OPTIMIZATION_STEP");
  });
});
