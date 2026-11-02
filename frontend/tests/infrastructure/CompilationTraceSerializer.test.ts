import { describe, expect, it } from "vitest";
import { demoTrace } from "../../src/infrastructure/demo/demoTrace";
import { demoTraceFull } from "../../src/infrastructure/demo/demoTraceFull";
import {
  deserializeCompilationTrace,
  serializeCompilationTrace,
} from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import type { CompilationTrace } from "../../src/domain/model/compilation/CompilationTrace";

describe("CompilationTraceSerializer", () => {
  it("serializes and deserializes demoTrace preserving all structures and relation sets", () => {
    const serializedJsonString: string = serializeCompilationTrace(demoTrace);
    const restoredTrace: CompilationTrace = deserializeCompilationTrace(serializedJsonString);

    expect(restoredTrace.representations.length).toBe(demoTrace.representations.length);
    expect(restoredTrace.relations.length).toBe(demoTrace.relations.length);

    for (let index = 0; index < demoTrace.relations.length; index++) {
      const originalRelation = demoTrace.relations[index];
      const restoredRelation = restoredTrace.relations[index];

      expect(restoredRelation.id).toBe(originalRelation.id);
      expect(restoredRelation.type).toBe(originalRelation.type);
      expect(Array.from(restoredRelation.sources)).toEqual(Array.from(originalRelation.sources));
      expect(Array.from(restoredRelation.targets)).toEqual(Array.from(originalRelation.targets));
    }
  });

  it("serializes and deserializes demoTraceFull with tree ASTs and origins", () => {
    const serializedJsonString: string = serializeCompilationTrace(demoTraceFull);
    const restoredTrace: CompilationTrace = deserializeCompilationTrace(serializedJsonString);

    expect(restoredTrace.representations.length).toBe(demoTraceFull.representations.length);
    expect(restoredTrace.relations.length).toBe(demoTraceFull.relations.length);
  });

  it("throws descriptive error on invalid JSON syntax", () => {
    expect(() => deserializeCompilationTrace("{ broken: true, ")).toThrowError(
      /Invalid JSON syntax/,
    );
  });

  it("throws descriptive Zod validation error when root object does not match schema", () => {
    expect(() => deserializeCompilationTrace(JSON.stringify({ onlyFoo: "bar" }))).toThrowError(
      /Invalid CompilationTrace format/,
    );
  });

  it("throws descriptive error when relations or representations are not arrays", () => {
    expect(() =>
      deserializeCompilationTrace(
        JSON.stringify({
          optimizationSteps: [],
          representations: "not-an-array",
          relations: [],
        }),
      ),
    ).toThrowError(/Invalid CompilationTrace format/);
  });

  it("enforces domain invariants through TraceValidator during deserialization", () => {
    // Duplicate fragment ID across representations breaks domain invariant
    const invalidTraceJson: string = JSON.stringify({
      optimizationSteps: [],
      representations: [
        {
          id: "REP_1",
          stage: "JACK",
          sequenceNumber: 0,
          content: { text: "var x;", fragmentMappings: [] },
          fragments: [{ id: "FRAG_DUP", type: "LOCAL_VARIABLE" }],
        },
        {
          id: "REP_2",
          stage: "VM",
          sequenceNumber: 1,
          content: { text: "push local 0", fragmentMappings: [] },
          fragments: [{ id: "FRAG_DUP", type: "VM_INSTRUCTION" }],
        },
      ],
      relations: [],
    });

    expect(() => deserializeCompilationTrace(invalidTraceJson)).toThrowError(
      /Duplicate fragment ID 'FRAG_DUP'/,
    );
  });
});
