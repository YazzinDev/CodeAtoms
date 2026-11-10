import { describe, expect, it } from "vitest";
import { AstFragmentType } from "../../../../src/domain/model/fragment/AstFragmentType";
import {
  OptimizationRule,
  type OptimizationStep,
} from "../../../../src/domain/model/compilation/OptimizationStep";
import type { CompilationTrace } from "../../../../src/domain/model/compilation/CompilationTrace";
import { RelationType } from "../../../../src/domain/model/relation/RelationType";
import { JackStage } from "../../../../src/domain/model/representation/JackStage";
import { checkCompilationTrace } from "../../../../src/domain/services/TraceValidator";
import { CompilationTraceApiDtoSchema } from "../../../../src/infrastructure/api/dto/CompilationTraceApiDto";
import { CompilationTraceApiMapper } from "../../../../src/infrastructure/api/mapper/CompilationTraceApiMapper";
import {
  deserializeCompilationTrace,
  serializeCompilationTrace,
} from "../../../../src/infrastructure/serialization/CompilationTraceSerializer";

const step: OptimizationStep = {
  rule: OptimizationRule.CONSTANT_FOLDING,
  explanation: "Evaluate constant operands.",
  sourceFile: "Main.jack",
  beforeAst: "AST_0",
  beforeJack: "JACK_0",
  afterAst: "OPTIMIZED_AST_0",
  afterJack: "OPTIMIZED_JACK_0",
  relationId: "R_0",
};

/** Creates the four representations for one real fragment replacement. */
function traceWithOptimization(): CompilationTrace {
  return {
    representations: [
      {
        id: "JACK_0",
        stage: JackStage.JACK,
        sequenceNumber: 0,
        sourceFile: "Main.jack",
        content: { text: "", fragmentMappings: [] },
        fragments: [],
      },
      {
        id: "AST_0",
        stage: JackStage.AST,
        sequenceNumber: 1,
        sourceFile: "Main.jack",
        content: { roots: [{ fragmentId: "A_0", label: "before", children: [] }] },
        fragments: [{ id: "A_0", type: AstFragmentType.INTEGER_CONSTANT_NODE }],
      },
      {
        id: "OPTIMIZED_AST_0",
        stage: JackStage.OPTIMIZED_AST,
        sequenceNumber: 2,
        sourceFile: "Main.jack",
        content: { roots: [{ fragmentId: "A_1", label: "after", children: [] }] },
        fragments: [{ id: "A_1", type: AstFragmentType.INTEGER_CONSTANT_NODE }],
      },
      {
        id: "OPTIMIZED_JACK_0",
        stage: JackStage.OPTIMIZED_JACK,
        sequenceNumber: 2,
        sourceFile: "Main.jack",
        content: { text: "", fragmentMappings: [] },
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
  it("round trips the rule, state references and relation through the serializer", () => {
    // Arrange
    const trace = traceWithOptimization();

    // Act
    const dto = CompilationTraceApiDtoSchema.parse(CompilationTraceApiMapper.toDto(trace));
    const restored = deserializeCompilationTrace(serializeCompilationTrace(trace));

    // Assert
    expect(dto.optimizationSteps).toEqual([step]);
    expect(restored).toEqual(trace);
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
        roots: [
          { fragmentId: "A_1", label: "first", children: [] },
          { fragmentId: "A_2", label: "second", children: [] },
        ],
      },
      fragments: [
        ...afterAst.fragments,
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
      relations: [{ ...trace.relations[0], targets: new Set(["A_1", "A_2"]) }],
    };

    // Act
    const validation = checkCompilationTrace(expandedTrace);

    // Assert
    expect(validation).toMatchObject({ isValid: true, errors: [] });
  });

  it.each([
    { scenario: "foreign source file", override: { sourceFile: "Other.jack" } },
    { scenario: "missing relation", override: { relationId: "missing" } },
    { scenario: "original AST as the after state", override: { afterAst: "AST_0" } },
  ])("rejects a step with $scenario", ({ override }) => {
    // Arrange
    const trace = { ...traceWithOptimization(), optimizationSteps: [{ ...step, ...override }] };

    // Act
    const validation = checkCompilationTrace(trace);

    // Assert
    expect(validation.errors.map((error) => error.code)).toContain("INVALID_OPTIMIZATION_STEP");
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
    const dto = CompilationTraceApiMapper.toDto(traceWithOptimization());
    const missingHistory = { representations: dto.representations, relations: dto.relations };

    // Act
    const parsed = CompilationTraceApiDtoSchema.safeParse(missingHistory);

    // Assert
    expect(parsed.success).toBe(false);
  });

  it("rejects unknown optimization rules on the wire", () => {
    // Arrange
    const dto = CompilationTraceApiMapper.toDto(traceWithOptimization());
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

  it("requires a history step for optimized representations", () => {
    // Arrange
    const trace = { ...traceWithOptimization(), relations: [], optimizationSteps: [] };

    // Act
    const validation = checkCompilationTrace(trace);

    // Assert
    expect(validation.errors.map((error) => error.message)).toContain(
      "Optimized representation 'OPTIMIZED_AST_0' has no optimization step.",
    );
  });

  it.each([
    { scenario: "duplicate", sequence: 2, code: "DUPLICATE_SOURCE_STATE" },
    { scenario: "unreferenced later", sequence: 3, code: "INVALID_OPTIMIZATION_STEP" },
    { scenario: "unreferenced earlier", sequence: 1, code: "INVALID_OPTIMIZATION_STEP" },
  ])("rejects a $scenario optimized source state", ({ sequence, code }) => {
    // Arrange
    const trace = traceWithOptimization();
    const extraState = {
      ...trace.representations[2],
      id: "EXTRA_STATE",
      sequenceNumber: sequence,
      content: { roots: [] },
      fragments: [],
    };
    const invalid = { ...trace, representations: [...trace.representations, extraState] };

    // Act
    const validation = checkCompilationTrace(invalid);

    // Assert
    expect(validation.errors.map((error) => error.code)).toContain(code);
  });
});
