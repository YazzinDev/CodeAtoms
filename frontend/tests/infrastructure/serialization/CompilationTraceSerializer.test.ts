import {
  TraceValidationException,
  ValidationErrorCode,
} from "../../../src/domain/services/TraceValidator";
import duplicateFragmentTrace from "../../fixtures/trace-validation/identity/duplicate-fragment-id.json?raw";
import containmentCycleTrace from "../../fixtures/trace-validation/containment/cycle.json?raw";
import multipleParentsTrace from "../../fixtures/trace-validation/containment/multiple-parents.json?raw";
import crossRepresentationContainmentTrace from "../../fixtures/trace-validation/containment/cross-representation.json?raw";
import unknownEndpointsTrace from "../../fixtures/trace-validation/relations/unknown-endpoints.json?raw";
import selfTransformationTrace from "../../fixtures/trace-validation/relations/self-transformation.json?raw";
import outOfBoundsRangeTrace from "../../fixtures/trace-validation/content/out-of-bounds-range.json?raw";
import unknownTextFragmentTrace from "../../fixtures/trace-validation/content/unknown-text-fragment.json?raw";
import unknownTreeFragmentTrace from "../../fixtures/trace-validation/content/unknown-tree-fragment.json?raw";
import repeatedTreeAncestorTrace from "../../fixtures/trace-validation/content/repeated-tree-ancestor.json?raw";
import { captureThrownError } from "../support/captureThrownError";
import { describe, expect, it } from "vitest";
import { demoTrace } from "../../fixtures/demo/demoTrace";
import { demoTraceFull } from "../../fixtures/demo/demoTraceFull";
import {
  deserializeCompilationTrace,
  serializeCompilationTrace,
} from "../../../src/infrastructure/serialization/CompilationTraceSerializer";

describe("CompilationTraceSerializer", () => {
  it.each([
    ["text representations", demoTrace],
    ["tree representations and origins", demoTraceFull],
  ])("preserves all data and relation sets when serializing %s", (_, exampleTrace) => {
    // Arrange
    const sourceTrace = structuredClone(exampleTrace);

    // Act
    const serializedJsonString = serializeCompilationTrace(sourceTrace);
    const restoredTrace = deserializeCompilationTrace(serializedJsonString);

    // Assert
    expect(sourceTrace).toEqual(exampleTrace);
    expect(restoredTrace).toEqual(exampleTrace);
  });

  it.each([
    { scenario: "invalid JSON", payload: "{ broken: true, ", message: /Invalid JSON syntax/ },
    {
      scenario: "missing trace properties",
      payload: JSON.stringify({ onlyFoo: "bar" }),
      message: /Invalid CompilationTrace format/,
    },
    {
      scenario: "non-array representations",
      payload: JSON.stringify({
        optimizationSteps: [],
        representations: "not-an-array",
        relations: [],
      }),
      message: /Invalid CompilationTrace format/,
    },
  ])("reports $scenario", ({ payload, message }) => {
    // Arrange
    const invalidTraceJson = payload;

    // Act
    const deserializationError = captureThrownError(() =>
      deserializeCompilationTrace(invalidTraceJson),
    );

    // Assert
    expect(deserializationError).toBeInstanceOf(Error);
    expect((deserializationError as Error).message).toMatch(message);
  });

  it.each([
    {
      violation: "the same fragment ID in two representations",
      traceJson: duplicateFragmentTrace,
      expectedErrors: [{ code: ValidationErrorCode.DUPLICATE_FRAGMENT_ID, entityId: "J_PARENT" }],
    },
    {
      violation: "a cycle of CONTAINS relations",
      traceJson: containmentCycleTrace,
      expectedErrors: [{ code: ValidationErrorCode.CYCLIC_CONTAINMENT_HIERARCHY }],
    },
    {
      violation: "two CONTAINS parents for one fragment",
      traceJson: multipleParentsTrace,
      expectedErrors: [
        { code: ValidationErrorCode.MULTIPLE_CONTAINS_PARENTS, entityId: "J_CHILD" },
      ],
    },
    {
      violation: "a CONTAINS relation between different representations",
      traceJson: crossRepresentationContainmentTrace,
      expectedErrors: [
        { code: ValidationErrorCode.CROSS_REPRESENTATION_CONTAINS, entityId: "CROSS_CONTAINS" },
      ],
    },
    {
      violation: "relation endpoints that name undeclared fragments",
      traceJson: unknownEndpointsTrace,
      expectedErrors: [
        { code: ValidationErrorCode.UNKNOWN_RELATION_SOURCE, entityId: "UNKNOWN_ENDPOINTS" },
        { code: ValidationErrorCode.UNKNOWN_RELATION_TARGET, entityId: "UNKNOWN_ENDPOINTS" },
      ],
    },
    {
      violation: "a MAPS_TO relation within one representation",
      traceJson: selfTransformationTrace,
      expectedErrors: [{ code: ValidationErrorCode.SELF_TRANSFORMATION, entityId: "SELF_MAPPING" }],
    },
    {
      violation: "a text range ending beyond the last character",
      traceJson: outOfBoundsRangeTrace,
      expectedErrors: [{ code: ValidationErrorCode.INVALID_TEXT_RANGE, entityId: "J_PARENT" }],
    },
    {
      violation: "a text mapping for an undeclared fragment",
      traceJson: unknownTextFragmentTrace,
      expectedErrors: [
        {
          code: ValidationErrorCode.FRAGMENT_NOT_IN_REPRESENTATION,
          entityId: "MISSING_TEXT_FRAGMENT",
        },
        { code: ValidationErrorCode.MISSING_TEXT_MAPPING, entityId: "J_PARENT" },
      ],
    },
    {
      violation: "a tree node for an undeclared fragment",
      traceJson: unknownTreeFragmentTrace,
      expectedErrors: [
        { code: ValidationErrorCode.TREE_NODE_NOT_IN_FRAGMENTS, entityId: "MISSING_TREE_FRAGMENT" },
      ],
    },
    {
      violation: "a tree node using the ID of its ancestor",
      traceJson: repeatedTreeAncestorTrace,
      expectedErrors: [
        { code: ValidationErrorCode.CYCLIC_TREE_NODE_HIERARCHY, entityId: "AST_ROOT" },
      ],
    },
  ])("rejects traces with $violation during deserialization", ({ traceJson, expectedErrors }) => {
    // Arrange
    const invalidTraceJson = traceJson;

    // Act
    const deserializationError = captureThrownError(() =>
      deserializeCompilationTrace(invalidTraceJson),
    );

    // Assert
    expect(deserializationError).toBeInstanceOf(TraceValidationException);
    expect(deserializationError).toMatchObject({ errors: expectedErrors });
  });
});
