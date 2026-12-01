import { captureThrownError } from "../../support/captureThrownError";
import { describe, expect, it } from "vitest";
import type { CompilationTrace } from "../../../../src/domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../../../src/domain/model/fragment/FragmentId";
import { JackFragmentType } from "../../../../src/domain/model/fragment/JackFragmentType";
import { PascalFragmentType } from "../../../../src/domain/model/fragment/PascalFragmentType";
import { JasminFragmentType } from "../../../../src/domain/model/fragment/JasminFragmentType";
import { RelationType } from "../../../../src/domain/model/relation/RelationType";
import type { Representation } from "../../../../src/domain/model/representation/Representation";
import type { TextContent } from "../../../../src/domain/model/representation/content/TextContent";
import type { FragmentTextMapping } from "../../../../src/domain/model/representation/content/FragmentTextMapping";
import { buildGraphIndices } from "../../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../../src/domain/services/GraphTraversal";
import { CompilationTraceApiDtoSchema } from "../../../../src/infrastructure/contract/dto/CompilationTraceApiDto";
import { CompilationTraceApiMapper } from "../../../../src/infrastructure/contract/mapper/CompilationTraceApiMapper";
import type { CompilationTraceApiDto } from "../../../../src/infrastructure/contract/dto/CompilationTraceApiDto";
import {
  deserializeCompilationTrace,
  serializeCompilationTrace,
} from "../../../../src/infrastructure/serialization/CompilationTraceSerializer";
import traceContractJson from "../../../../../backend/src/test/resources/trace-contract/assignment.expected.json?raw";
import traceEdgeCasesJson from "../../../../../backend/src/test/resources/trace-contract/optimization.expected.json?raw";
import traceEnumsJson from "../../../../../backend/src/test/resources/trace-contract/enums.expected.json?raw";
import customRepresentationJson from "../../../../../backend/src/test/resources/trace-contract/custom-representation.expected.json?raw";
import { OptimizationRule } from "../../../../src/domain/model/compilation/OptimizationStep";

function textContentAt(trace: CompilationTrace, displayName: string): TextContent {
  const representation: Representation | undefined = trace.representations.find(
    (candidateRepresentation: Representation): boolean =>
      candidateRepresentation.displayName === displayName,
  );

  // Fail at the contract boundary when the backend changes a text representation's shape.
  if (!representation || !("text" in representation.content)) {
    throw new Error(`Expected text representation for ${displayName}`);
  }

  return representation.content;
}

function selectedText(textContent: TextContent, fragmentId: FragmentId): readonly string[] {
  const fragmentMapping: FragmentTextMapping | undefined = textContent.fragmentTextMappings.find(
    (candidateMapping: FragmentTextMapping): boolean => candidateMapping.fragmentId === fragmentId,
  );

  // A declared text fragment must remain selectable after DTO deserialization.
  if (!fragmentMapping) {
    throw new Error(`Missing text mapping for ${fragmentId}`);
  }

  // JavaScript slice excludes its upper boundary, while the wire format includes the last character.
  return fragmentMapping.ranges.map((characterRange): string =>
    textContent.text.slice(characterRange.startOffset, characterRange.endOffset + 1),
  );
}

describe("Java backend trace contract", () => {
  it("validates and preserves a producer-defined representation name and fragment type from the backend", () => {
    const trace = deserializeCompilationTrace(customRepresentationJson);

    expect(trace.representations[0].displayName).toBe("Pascal source");
    expect(textContentAt(trace, "Pascal source").syntax).toBe("pascal");
    expect(trace.representations[0].fragments[0].type).toBe("PASCAL_INTEGER_LITERAL");
    expect(selectedText(textContentAt(trace, "Pascal source"), "VALUE")).toEqual(["42"]);
    expect(JSON.parse(serializeCompilationTrace(trace))).toEqual(
      JSON.parse(customRepresentationJson),
    );
  });

  it("keeps the known enum values aligned with the backend", () => {
    // Arrange
    const enumPayload = traceEnumsJson;

    // Act
    const backendEnums = JSON.parse(enumPayload);

    // Assert
    expect(backendEnums).toEqual({
      relationTypes: Object.values(RelationType),
      optimizationRules: Object.values(OptimizationRule),
      pascalFragmentTypes: Object.values(PascalFragmentType),
      jasminFragmentTypes: Object.values(JasminFragmentType),
    });
  });

  it("reads trace collections, string IDs and text or tree content from the backend JSON contract", () => {
    // Arrange
    const rawPayload: Record<string, unknown> = JSON.parse(traceContractJson);

    // Act
    const traceDto: CompilationTraceApiDto = CompilationTraceApiDtoSchema.parse(rawPayload);

    // Assert
    expect(Object.keys(rawPayload).sort()).toEqual([
      "optimizationSteps",
      "relations",
      "representations",
    ]);
    expect(traceContractJson).not.toMatch(/"(?:contentType|@class|@type|value)"\s*:/);
    expect(
      traceDto.representations.map((representationDto) => representationDto.displayName),
    ).toEqual(["Jack", "AST", "VM"]);
    expect(Object.keys(traceDto.representations[0]).sort()).toEqual([
      "content",
      "displayName",
      "fragments",
      "id",
      "sources",
    ]);
    expect(Object.keys(traceDto.representations[0].content).sort()).toEqual([
      "fragmentTextMappings",
      "lineNumberMappings",
      "syntax",
      "text",
    ]);
    expect(Object.keys(traceDto.representations[1].content)).toEqual(["roots"]);
    expect(traceDto.representations[0].fragments[0]).toEqual({
      id: "J_BLOCK",
      type: JackFragmentType.STATEMENT_BLOCK,
    });
    for (const relation of traceDto.relations) {
      expect(relation.sources, relation.id).toBeInstanceOf(Array);
      expect(relation.targets, relation.id).toBeInstanceOf(Array);
    }
  });

  it("exports only relation identity, type and endpoints", () => {
    // Arrange
    const payload = traceContractJson;

    // Act
    const relationPayloads: Record<string, unknown>[] = JSON.parse(payload).relations;

    // Assert
    for (const relationPayload of relationPayloads) {
      expect(Object.keys(relationPayload).sort()).toEqual(["id", "sources", "targets", "type"]);
    }
  });

  it("preserves inclusive text ranges, CRLF and multiple ranges", () => {
    // Arrange
    const sourceJson = traceContractJson;

    // Act
    const trace = deserializeCompilationTrace(sourceJson);
    const jackContent: TextContent = textContentAt(trace, "Jack");
    const vmContent: TextContent = textContentAt(trace, "VM");

    // Assert
    expect(jackContent.text).toContain("contract fixture\r\n");
    expect(selectedText(jackContent, "J_TARGET")).toEqual(["x"]);
    expect(selectedText(jackContent, "J_EXPR")).toEqual(["2 + 3"]);
    expect(selectedText(jackContent, "J_LEFT")).toEqual(["2"]);
    expect(selectedText(jackContent, "J_RIGHT")).toEqual(["3"]);
    expect(selectedText(vmContent, "V_EXPR")).toEqual(["push constant 2\npush constant 3", "add"]);
    expect(selectedText(vmContent, "V_TARGET")).toEqual(["pop local 0"]);
  });

  it("supports bidirectional navigation through transformation relations", () => {
    // Arrange
    const trace = deserializeCompilationTrace(traceContractJson);
    const graphIndices = buildGraphIndices(trace);

    // Act
    const leftOperandTraversal = traverseRepresentationsBreadthFirst("J_LEFT", graphIndices);
    const assignmentTargetTraversal = traverseRepresentationsBreadthFirst("V_TARGET", graphIndices);

    // Assert
    expect(leftOperandTraversal.fragments).toEqual(new Set(["J_LEFT", "A_LEFT", "V_LEFT"]));
    expect(leftOperandTraversal.contextualFragments.size).toBe(0);
    expect(assignmentTargetTraversal.fragments).toEqual(
      new Set(["J_TARGET", "A_TARGET", "V_TARGET"]),
    );
    expect(graphIndices.parentByFragmentId.get("A_OP")).toBe("A_EXPR");
    expect(graphIndices.parentByFragmentId.get("V_LEFT")).toBe("V_EXPR");
  });

  it("restores many-to-many replacements, removals and insertions", () => {
    // Arrange
    // This fixture specifies relation shapes without a complete optimization history.
    const dto = CompilationTraceApiDtoSchema.parse(JSON.parse(traceEdgeCasesJson));

    // Act
    const edgeCaseTrace: CompilationTrace = CompilationTraceApiMapper.toDomain(dto);
    const optimizationRelation = edgeCaseTrace.relations.find(
      (candidateRelation): boolean => candidateRelation.id === "MANY_TO_MANY",
    );
    const eliminationRelation = edgeCaseTrace.relations.find(
      (candidateRelation): boolean => candidateRelation.id === "ELIMINATION",
    );

    const insertionRelation = edgeCaseTrace.relations.find(
      (candidateRelation): boolean => candidateRelation.id === "INSERTION",
    );

    const serialized = JSON.parse(serializeCompilationTrace(edgeCaseTrace));

    // Assert
    expect(optimizationRelation?.sources).toEqual(new Set(["LEFT", "RIGHT"]));
    expect(optimizationRelation?.targets).toEqual(new Set(["NEW_LEFT", "NEW_RIGHT"]));
    expect(eliminationRelation?.type).toBe(RelationType.OPTIMIZED_TO);
    expect(eliminationRelation?.targets).toEqual(new Set());
    expect(insertionRelation).toEqual({
      id: "INSERTION",
      type: RelationType.OPTIMIZED_TO,
      sources: new Set(),
      targets: new Set(["INSERTED"]),
    });
    expect(serialized).toEqual(JSON.parse(traceEdgeCasesJson));
  });

  it("round-trips the complete Java payload without losing content or relations", () => {
    // Arrange
    const sourceJson = traceContractJson;

    // Act
    const trace = deserializeCompilationTrace(sourceJson);
    const serialized = JSON.parse(serializeCompilationTrace(trace));

    // Assert
    expect(serialized).toEqual(JSON.parse(traceContractJson));
  });

  it("rejects Java-shaped ID wrappers instead of primitive strings", () => {
    // Arrange
    const invalidTraceDto: CompilationTraceApiDto = JSON.parse(traceContractJson);
    const invalidPayload = {
      ...invalidTraceDto,
      representations: invalidTraceDto.representations.map((representationDto) => ({
        ...representationDto,
        id: { value: representationDto.id },
      })),
    };

    // Act
    const deserializationError = captureThrownError(() =>
      deserializeCompilationTrace(JSON.stringify(invalidPayload)),
    );

    // Assert
    expect(deserializationError).toBeInstanceOf(Error);
    expect((deserializationError as Error).message).toMatch("Invalid CompilationTrace format");
  });

  it("rejects undeclared endpoints after schema validation", () => {
    // Arrange
    const invalidTraceDto: CompilationTraceApiDto = JSON.parse(traceContractJson);
    const invalidPayload = {
      ...invalidTraceDto,
      relations: [
        ...invalidTraceDto.relations,
        {
          id: "BROKEN_ENDPOINT",
          type: RelationType.MAPS_TO,
          sources: ["A_LEFT"],
          targets: ["UNDECLARED_FRAGMENT"],
        },
      ],
    };

    // Act
    const deserializationError = captureThrownError(() =>
      deserializeCompilationTrace(JSON.stringify(invalidPayload)),
    );

    // Assert
    expect(deserializationError).toBeInstanceOf(Error);
    expect((deserializationError as Error).message).toMatch("UNDECLARED_FRAGMENT");
  });
});
