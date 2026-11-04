import { describe, expect, it } from "vitest";
import { FragmentType } from "../../src/domain/model/fragment/FragmentType";
import {
  OptimizationRule,
  type OptimizationStep,
} from "../../src/domain/model/compilation/OptimizationStep";
import type { CompilationTrace } from "../../src/domain/model/compilation/CompilationTrace";
import { RelationType } from "../../src/domain/model/relation/RelationType";
import { Stage } from "../../src/domain/model/representation/Stage";
import { checkCompilationTrace } from "../../src/domain/services/TraceValidator";
import { CompilationTraceApiDtoSchema } from "../../src/infrastructure/api/dto/CompilationTraceApiDto";
import { CompilationTraceApiMapper } from "../../src/infrastructure/api/mapper/CompilationTraceApiMapper";
import {
  deserializeCompilationTrace,
  serializeCompilationTrace,
} from "../../src/infrastructure/serialization/CompilationTraceSerializer";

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
        stage: Stage.JACK,
        sequenceNumber: 0,
        sourceFile: "Main.jack",
        content: { text: "", fragmentMappings: [] },
        fragments: [],
      },
      {
        id: "AST_0",
        stage: Stage.AST,
        sequenceNumber: 1,
        sourceFile: "Main.jack",
        content: { roots: [{ fragmentId: "A_0", label: "before", children: [] }] },
        fragments: [{ id: "A_0", type: FragmentType.INTEGER_CONSTANT_NODE }],
      },
      {
        id: "OPTIMIZED_AST_0",
        stage: Stage.OPTIMIZED_AST,
        sequenceNumber: 2,
        sourceFile: "Main.jack",
        content: { roots: [{ fragmentId: "A_1", label: "after", children: [] }] },
        fragments: [{ id: "A_1", type: FragmentType.INTEGER_CONSTANT_NODE }],
      },
      {
        id: "OPTIMIZED_JACK_0",
        stage: Stage.OPTIMIZED_JACK,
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
    optimizationSteps: [step],
  };
}

describe("Optimization step contract", () => {
  it("round trips the rule, state references and relation through the real serializer", () => {
    const trace = traceWithOptimization();
    const dto = CompilationTraceApiMapper.toDto(trace);
    expect(CompilationTraceApiDtoSchema.parse(dto).optimizationSteps).toEqual([step]);
    expect(deserializeCompilationTrace(serializeCompilationTrace(trace)).optimizationSteps).toEqual(
      [step],
    );
  });

  it("accepts empty targets for removal and rejects foreign state references", () => {
    const trace = traceWithOptimization();
    const removal = {
      ...trace,
      relations: [{ ...trace.relations[0], targets: new Set<string>() }],
    };
    expect(checkCompilationTrace(removal).isValid).toBe(true);
    const invalid = { ...trace, optimizationSteps: [{ ...step, afterAst: "AST_0" }] };
    expect(checkCompilationTrace(invalid).errors.map((error) => error.code)).toContain(
      "INVALID_OPTIMIZATION_STEP",
    );
  });

  it("accepts a transformation with multiple replacement fragments", () => {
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
      fragments: [...afterAst.fragments, { id: "A_2", type: FragmentType.INTEGER_CONSTANT_NODE }],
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
    expect(checkCompilationTrace(expandedTrace).isValid).toBe(true);
  });

  it("rejects a step whose relation or source file does not match its states", () => {
    const trace = traceWithOptimization();
    const foreignSource = { ...trace, optimizationSteps: [{ ...step, sourceFile: "Other.jack" }] };
    const missingRelation = { ...trace, optimizationSteps: [{ ...step, relationId: "missing" }] };
    expect(checkCompilationTrace(foreignSource).errors.map((error) => error.code)).toContain(
      "INVALID_OPTIMIZATION_STEP",
    );
    expect(checkCompilationTrace(missingRelation).errors.map((error) => error.code)).toContain(
      "INVALID_OPTIMIZATION_STEP",
    );
  });

  it("rejects optimization fragments from the wrong AST state", () => {
    const trace = traceWithOptimization();
    const wrongSource = {
      ...trace,
      relations: [{ ...trace.relations[0], sources: new Set(["A_1"]) }],
    };
    const wrongTarget = {
      ...trace,
      relations: [{ ...trace.relations[0], targets: new Set(["A_0"]) }],
    };

    expect(checkCompilationTrace(wrongSource).errors.map((error) => error.code)).toContain(
      "INVALID_OPTIMIZATION_STEP",
    );
    expect(checkCompilationTrace(wrongTarget).errors.map((error) => error.code)).toContain(
      "INVALID_OPTIMIZATION_STEP",
    );
  });

  it("rejects missing history and unknown optimization rules", () => {
    const dto = CompilationTraceApiMapper.toDto(traceWithOptimization());
    expect(
      CompilationTraceApiDtoSchema.safeParse({
        representations: dto.representations,
        relations: dto.relations,
      }).success,
    ).toBe(false);
    expect(
      CompilationTraceApiDtoSchema.safeParse({
        ...dto,
        optimizationSteps: [{ ...step, rule: "UNKNOWN" }],
      }).success,
    ).toBe(false);
  });

  it("rejects omitted steps, later states and duplicate source states", () => {
    const trace = traceWithOptimization();
    expect(checkCompilationTrace({ ...trace, optimizationSteps: [] }).isValid).toBe(false);
    const missingHistory = { ...trace, relations: [], optimizationSteps: [] };
    expect(checkCompilationTrace(missingHistory).errors.map((error) => error.message)).toContain(
      "Optimized representation 'OPTIMIZED_AST_0' has no optimization step.",
    );

    const afterAst = trace.representations[2];
    const duplicate = { ...afterAst, id: "DUPLICATE", content: { roots: [] }, fragments: [] };
    expect(
      checkCompilationTrace({
        ...trace,
        representations: [...trace.representations, duplicate],
      }).errors.map((error) => error.code),
    ).toContain("DUPLICATE_SOURCE_STATE");

    const later = { ...duplicate, id: "LATER", sequenceNumber: 3 };
    expect(
      checkCompilationTrace({
        ...trace,
        representations: [...trace.representations, later],
      }).errors.map((error) => error.code),
    ).toContain("INVALID_OPTIMIZATION_STEP");

    // An earlier unreferenced state must also be rejected.
    const earlier = { ...duplicate, id: "EARLIER", sequenceNumber: 1 };
    expect(
      checkCompilationTrace({
        ...trace,
        representations: [...trace.representations, earlier],
      }).errors.map((error) => error.message),
    ).toContain("Optimized representation 'EARLIER' has no optimization step.");
  });
});
