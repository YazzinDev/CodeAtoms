import { describe, expect, it } from "vitest";
import { TARGET_COMPILERS, TargetCompiler } from "../../../src/application/model/TargetCompiler";
import { omitMachineOutput } from "../../../src/domain/services/omitMachineOutput";
import { validateCompilationTrace } from "../../../src/domain/services/TraceValidator";
import { exampleRepository } from "../../../src/infrastructure/examples/compilationExamples";

describe("Precompiled examples", () => {
  it.each(exampleRepository.examples)(
    "matches the sources and expected views of $id",
    (example) => {
      const trace = exampleRepository.loadExampleTrace(example.id);
      const names = trace.representations.map((representation) => representation.displayName);
      const sources = trace.representations
        .filter(
          (representation) =>
            representation.displayName === TARGET_COMPILERS[example.compiler].displayName,
        )
        .map((representation) => ({
          sourceFileName: representation.sources[0],
          sourceCode: "text" in representation.content ? representation.content.text : undefined,
        }));

      expect(sources).toEqual(example.sources);
      if (example.compiler === TargetCompiler.PASCAL) {
        expect(names).toEqual(["Pascal", "Parse Tree", "Jasmin"]);
        return;
      }

      expect(names).toEqual(expect.arrayContaining(["Jack", "AST", "VM", "Hack", "Binary"]));
      const traceWithoutMachineOutput = omitMachineOutput(trace);
      expect(
        traceWithoutMachineOutput.representations.every(
          (representation) =>
            representation.displayName !== "Hack" && representation.displayName !== "Binary",
        ),
      ).toBe(true);
      expect(() => validateCompilationTrace(traceWithoutMachineOutput)).not.toThrow();
    },
  );

  it("records all five Jack optimization rules in the optimization example", () => {
    const trace = exampleRepository.loadExampleTrace("jack-optimization-steps");

    expect([...new Set(trace.optimizationSteps.map((step) => step.rule))]).toEqual([
      "CONSTANT_FOLDING",
      "UNREACHABLE_CODE_ELIMINATION",
      "CONSTANT_PROPAGATION",
      "DEAD_ASSIGNMENT_ELIMINATION",
      "UNUSED_VARIABLE_ELIMINATION",
    ]);
  });
});
