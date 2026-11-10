import { describe, expect, it } from "vitest";
import twoFilesResponse from "../../fixtures/live-compilation/two-files/response.json";
import bootstrapResponse from "../../fixtures/live-compilation/bootstrap/response.json";
import osResponse from "../../fixtures/live-compilation/os-standalone/response.json";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import {
  resolveRepresentationFragments,
  resolveFragmentDepths,
} from "../../../src/application/services/TraceFocusService";
import { resolveMutedTextRanges } from "../../../src/presentation/codemirror/highlighting/sourceFileFocusExtension";
import { FragmentRangeIndex } from "../../../src/presentation/codemirror/content/FragmentRangeIndex";
import type { TextContent } from "../../../src/domain/model/representation/content/TextContent";
import { resolveRelatedFragments } from "../../../src/presentation/hooks/useRelatedFragmentIds";
import { JackFragmentType } from "../../../src/domain/model/fragment/JackFragmentType";
import { VmFragmentType } from "../../../src/domain/model/fragment/VmFragmentType";
import { HackFragmentType } from "../../../src/domain/model/fragment/HackFragmentType";
import { BinaryFragmentType } from "../../../src/domain/model/fragment/BinaryFragmentType";
import { getNextSelectedFragmentId } from "../../../src/application/services/FragmentSelectionService";

describe("Live Spring traces through binary", () => {
  it("preserves backend representation names", () => {
    const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
    expect(trace.representations.map(({ displayName }) => displayName)).toContain("Jack");
    expect(trace.representations.map(({ displayName }) => displayName)).toContain("Hack");
  });

  it("expands a binary word through its Hack block and continues to its parent", () => {
    // Arrange
    const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
    const graphIndices = buildGraphIndices(trace);
    const hack = trace.representations.find(
      (representation) => representation.displayName === "Hack",
    )!;
    const hackContent = hack.content as TextContent;
    const callOffset = hackContent.text.indexOf("@RETURN_1");
    const instructionOffset = hackContent.text.indexOf("M=M+1", callOffset);
    const hackInstructionId = hackContent.fragmentTextMappings.find(
      (fragmentMapping) =>
        graphIndices.fragmentById.get(fragmentMapping.fragmentId)?.type ===
          HackFragmentType.C_INSTRUCTION &&
        fragmentMapping.ranges.some((textRange) => textRange.startOffset === instructionOffset),
    )!.fragmentId;
    const binaryWordId = [
      ...resolveRelatedFragments(graphIndices, hackInstructionId).directFragmentIds,
    ].find(
      (fragmentId) =>
        graphIndices.fragmentById.get(fragmentId)?.type === BinaryFragmentType.BINARY_INSTRUCTION,
    )!;
    const binaryFieldId = graphIndices.childrenByFragmentId.get(binaryWordId)![0];
    const hackBlockId = graphIndices.parentByFragmentId.get(hackInstructionId)!;
    const vmCommandId = [
      ...resolveRelatedFragments(graphIndices, hackBlockId).directFragmentIds,
    ].find(
      (fragmentId) =>
        graphIndices.fragmentById.get(fragmentId)?.type ===
        VmFragmentType.FUNCTION_CALL_INSTRUCTION,
    )!;
    const vmBlockId = graphIndices.parentByFragmentId.get(vmCommandId)!;
    const select = (clickedFragmentId: string, selectedFragmentId: string): string =>
      getNextSelectedFragmentId(
        clickedFragmentId,
        selectedFragmentId,
        graphIndices.parentByFragmentId,
        resolveRelatedFragments(graphIndices, selectedFragmentId).directFragmentIds,
        graphIndices,
      );

    // Act
    const expandedSelections = [
      select(binaryFieldId, binaryFieldId),
      select(binaryFieldId, binaryWordId),
      select(binaryFieldId, hackBlockId),
    ];
    const hackBlockRelations = resolveRelatedFragments(graphIndices, hackBlockId);

    // Assert
    expect(vmBlockId).toBeDefined();
    expect(expandedSelections).toEqual([binaryWordId, hackBlockId, vmBlockId]);
    expect(hackBlockRelations.directFragmentIds).toContain(binaryWordId);
  });

  it("keeps a single Hack line's VM command contextual while its binary word stays direct", () => {
    // Arrange
    const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
    const graphIndices = buildGraphIndices(trace);
    const hack = trace.representations.find(
      (representation) => representation.displayName === "Hack",
    )!;
    const vm = trace.representations.find(
      (representation) =>
        representation.displayName === "VM" &&
        representation.sources.length === 1 &&
        representation.sources[0] === "Main.jack",
    )!;
    const hackContent = hack.content as TextContent;
    const vmContent = vm.content as TextContent;
    const depths = resolveFragmentDepths(graphIndices);
    const hackLineOffset = hackContent.text.indexOf("M=M+1");
    const hackLine = hackContent.fragmentTextMappings.find(
      (fragmentMapping) =>
        graphIndices.fragmentById.get(fragmentMapping.fragmentId)?.type ===
          HackFragmentType.C_INSTRUCTION &&
        fragmentMapping.ranges.some((textRange) => textRange.startOffset === hackLineOffset),
    )!.fragmentId;
    const vmCommand = new FragmentRangeIndex(vmContent, depths).findMostSpecificFragmentIdAt(
      vmContent.text.indexOf("function Main.compute 0"),
    )!;

    // Act
    const related = resolveRelatedFragments(graphIndices, hackLine);
    const binaryWords = [...related.directFragmentIds].filter(
      (fragmentId) =>
        graphIndices.representationByFragmentId.get(fragmentId)?.displayName === "Binary",
    );
    const wholeCommand = resolveRelatedFragments(graphIndices, vmCommand);

    // Assert
    expect(related.contextualFragmentIds).toContain(vmCommand);
    expect(related.directFragmentIds).not.toContain(vmCommand);
    expect(binaryWords).toHaveLength(1);
    expect(wholeCommand.directFragmentIds).toContain(hackLine);
    expect(wholeCommand.directFragmentIds).toContain(binaryWords[0]);
    expect(wholeCommand.contextualFragmentIds).not.toContain(hackLine);
  });
  it("maps a selected Hack computation to its binary field", () => {
    // Arrange
    const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
    const graphIndices = buildGraphIndices(trace);
    const hack = trace.representations.find(
      (representation) => representation.displayName === "Hack",
    )!;
    const hackContent = hack.content as TextContent;
    const computationOffset = hackContent.text.indexOf("M=M+1") + 2;

    // Act
    const computationId = new FragmentRangeIndex(
      hackContent,
      resolveFragmentDepths(graphIndices),
    ).findMostSpecificFragmentIdAt(computationOffset)!;
    const related = resolveRelatedFragments(graphIndices, computationId);
    const binaryField = [...related.directFragmentIds].find(
      (fragmentId) =>
        graphIndices.fragmentById.get(fragmentId)?.type === BinaryFragmentType.BINARY_COMP,
    );
    const binaryContent = trace.representations.find(
      (representation) => representation.displayName === "Binary",
    )!.content as TextContent;
    const binaryRange = binaryContent.fragmentTextMappings.find(
      (fragmentMapping) => fragmentMapping.fragmentId === binaryField,
    )!.ranges[0];

    // Assert
    expect(graphIndices.fragmentById.get(computationId)?.type).toBe(HackFragmentType.HACK_COMP);
    expect(binaryField).toBeDefined();
    expect(binaryContent.text.slice(binaryRange.startOffset, binaryRange.endOffset + 1)).toBe(
      "1110111",
    );
  });
  it.each([
    {
      scenario: "two files",
      response: twoFilesResponse,
      stages: ["Jack", "AST", "Optimized AST", "Optimized Jack", "VM", "Hack", "Binary"],
    },
    {
      scenario: "bootstrap",
      response: bootstrapResponse,
      stages: ["Jack", "AST", "VM", "Hack", "Binary"],
    },
    {
      scenario: "OS module",
      response: osResponse,
      stages: ["Jack", "AST", "VM", "Hack", "Binary"],
    },
  ])("accepts the complete HTTP trace for $scenario", ({ response, stages: expectedStages }) => {
    // Arrange
    const payload = JSON.stringify(response.trace);

    // Act
    const compiled = deserializeCompilationTrace(payload);
    const stages = new Set(
      compiled.representations.map((representation) => representation.displayName),
    );
    const binary = compiled.representations.at(-1)!;
    const words = (binary.content as TextContent).text.trim().split("\n");

    // Assert
    expect(stages).toEqual(new Set(expectedStages));
    expect(binary.sources).toContain(compiled.representations[0].sources[0]);
    expect(words).not.toHaveLength(0);
    for (const word of words) {
      expect(word).toMatch(/^[01]{16}$/);
    }
  });

  it("traces a folded expression to the binary word for its result", () => {
    // Arrange
    const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
    const graphIndices = buildGraphIndices(trace);
    const source = trace.representations.find(
      (representation) =>
        representation.displayName === "Jack" &&
        representation.sources.length === 1 &&
        representation.sources[0] === "Helper.jack",
    )!;
    const content = source.content as TextContent;
    const fragmentId = content.fragmentTextMappings.find(
      (mapping) =>
        graphIndices.fragmentById.get(mapping.fragmentId)?.type ===
        JackFragmentType.BINARY_EXPRESSION,
    )!.fragmentId;

    // Act
    const related = traverseRepresentationsBreadthFirst(fragmentId, graphIndices).fragments;
    const binary = trace.representations.find(
      (representation) => representation.displayName === "Binary",
    )!.content as TextContent;
    const words = binary.fragmentTextMappings
      .filter((fragmentMapping) => related.has(fragmentMapping.fragmentId))
      .flatMap((fragmentMapping) =>
        fragmentMapping.ranges.map((textRange) =>
          binary.text.slice(textRange.startOffset, textRange.endOffset + 1),
        ),
      );

    // Assert
    expect(words).toContain("0000000000000101");
    expect(words).not.toContain("0000000000000011");
  });

  it.each(["Optimized Jack", "VM"])(
    "selecting the folded value in %s reaches its expression and binary",
    (startingStage) => {
      // Arrange
      const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
      const graphIndices = buildGraphIndices(trace);
      const startingRepresentation = trace.representations.find(
        (representation) =>
          representation.displayName === startingStage &&
          representation.sources.length === 1 &&
          representation.sources[0] === "Helper.jack",
      )!;
      const startingContent = startingRepresentation.content as TextContent;
      const selectedOffset = startingContent.text.indexOf(
        startingStage === "VM" ? "push constant 5" : "5",
      );
      const selectedFragmentId = new FragmentRangeIndex(
        startingContent,
        resolveFragmentDepths(graphIndices),
      ).findMostSpecificFragmentIdAt(selectedOffset)!;

      // Act
      const relatedFragments = resolveRelatedFragments(graphIndices, selectedFragmentId);
      const reachedRepresentationIds = new Set(
        [...relatedFragments.directFragmentIds].map(
          (fragmentId) => graphIndices.representationByFragmentId.get(fragmentId)!.id,
        ),
      );
      const expectedRepresentationIds = new Set(
        trace.representations
          .filter(
            (representation) =>
              (representation.sources.length === 1 &&
                representation.sources[0] === "Helper.jack") ||
              representation.displayName === "Hack" ||
              representation.displayName === "Binary",
          )
          .map((representation) => representation.id),
      );

      // Assert
      expect(reachedRepresentationIds).toEqual(expectedRepresentationIds);
      for (const fragmentId of [
        ...relatedFragments.directFragmentIds,
        ...relatedFragments.contextualFragmentIds,
      ]) {
        expect(graphIndices.representationByFragmentId.get(fragmentId)!.sources).not.toEqual([
          "Main.jack",
        ]);
      }
    },
  );

  it("file focus follows the call sequence without claiming the called function body", () => {
    // Arrange
    const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
    const graphIndices = buildGraphIndices(trace);

    // Act
    const mainFragments = resolveRepresentationFragments(
      trace.representations.filter(
        (representation) =>
          representation.sources.length === 1 && representation.sources[0] === "Main.jack",
      ),
      graphIndices,
    );
    const helperFragments = resolveRepresentationFragments(
      trace.representations.filter(
        (representation) =>
          representation.sources.length === 1 && representation.sources[0] === "Helper.jack",
      ),
      graphIndices,
    );
    const binaryRepresentation = trace.representations.find(
      (representation) => representation.displayName === "Binary",
    )!;
    const mainWords = binaryRepresentation.fragments.filter((fragment) =>
      mainFragments.has(fragment.id),
    );
    const helperWords = binaryRepresentation.fragments.filter((fragment) =>
      helperFragments.has(fragment.id),
    );
    const binaryContent = binaryRepresentation.content as TextContent;
    const mutedRanges = resolveMutedTextRanges(binaryContent, mainFragments);
    const helperWordMapping = binaryContent.fragmentTextMappings.find(
      (fragmentMapping) => fragmentMapping.fragmentId === helperWords[0].id,
    )!;

    // Assert
    expect(mainWords.length).toBeGreaterThan(0);
    expect(helperWords.length).toBeGreaterThan(0);
    expect(mainWords.filter((fragment) => helperFragments.has(fragment.id))).toEqual([]);
    expect(
      mutedRanges.filter(
        (textRange) =>
          textRange.startOffset <= helperWordMapping.ranges[0].startOffset &&
          textRange.endOffset >= helperWordMapping.ranges[0].endOffset,
      ),
    ).not.toHaveLength(0);
  });

  it.each([
    { scenario: "bootstrap", response: bootstrapResponse },
    { scenario: "OS module", response: osResponse },
  ])("keeps $scenario outside submitted file ownership", ({ response }) => {
    // Arrange
    const compiled = deserializeCompilationTrace(JSON.stringify(response.trace));
    const indices = buildGraphIndices(compiled);
    const sourceFile = compiled.representations[0].sources[0];

    // Act
    const owned = resolveRepresentationFragments(
      compiled.representations.filter(
        (representation) =>
          representation.sources.length === 1 && representation.sources[0] === sourceFile,
      ),
      indices,
    );
    const supportingVm = compiled.representations.filter(
      (representation) =>
        representation.displayName === "VM" && !representation.sources.includes(sourceFile),
    );

    // Assert
    expect(supportingVm).not.toHaveLength(0);
    expect(
      supportingVm
        .flatMap((representation) => representation.fragments)
        .filter((fragment) => owned.has(fragment.id)),
    ).toEqual([]);
  });

  it.each(["Hack", "Binary"])(
    "keeps %s stack initialization readable only in the bootstrap tab",
    (stage) => {
      // Arrange
      const compiledTrace = deserializeCompilationTrace(JSON.stringify(bootstrapResponse.trace));
      const bootstrapVm = compiledTrace.representations.find(
        (representation) => representation.id === "VM_BOOTSTRAP",
      )!;
      const focusedIndices = buildGraphIndices(compiledTrace);

      // Act
      const bootstrapFragments = resolveRepresentationFragments([bootstrapVm], focusedIndices);
      const sourceFragments = resolveRepresentationFragments(
        compiledTrace.representations.filter(
          (representation) =>
            representation.sources.length === 1 && representation.sources[0] === "Main.jack",
        ),
        focusedIndices,
      );
      const machineContent = compiledTrace.representations.find(
        (representation) => representation.displayName === stage,
      )!.content as TextContent;
      const bootstrapMuted = resolveMutedTextRanges(machineContent, bootstrapFragments);
      const sourceMuted = resolveMutedTextRanges(machineContent, sourceFragments);

      // Assert
      expect(bootstrapMuted).not.toContainEqual(expect.objectContaining({ startOffset: 0 }));
      expect(sourceMuted).toContainEqual(expect.objectContaining({ startOffset: 0 }));
    },
  );
});
