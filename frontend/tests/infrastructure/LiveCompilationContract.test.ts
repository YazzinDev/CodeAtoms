import { describe, expect, it } from "vitest";
import twoFilesResponse from "../fixtures/live-compilation/two-files/response.json";
import bootstrapResponse from "../fixtures/live-compilation/bootstrap/response.json";
import osResponse from "../fixtures/live-compilation/os-standalone/response.json";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../src/domain/services/GraphTraversal";
import {
  resolveRepresentationFragments,
  resolveFragmentDepths,
} from "../../src/application/services/TraceFocusService";
import { resolveMutedTextRanges } from "../../src/presentation/codemirror/sourceFileFocusExtension";
import { FragmentRangeIndex } from "../../src/presentation/codemirror/FragmentRangeIndex";
import type { TextContent } from "../../src/domain/model/representation/content/TextContent";
import { resolveRelatedFragments } from "../../src/presentation/hooks/useRelatedFragmentIds";
import { FragmentType } from "../../src/domain/model/fragment/FragmentType";
import { getNextSelectedFragmentId } from "../../src/application/services/FragmentSelectionService";

const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
const graphIndices = buildGraphIndices(trace);

describe("Live Spring traces through binary", () => {
  it("expands a binary word through its Hack block and continues to its parent", () => {
    const hack = trace.representations.find((representation) => representation.stage === "HACK")!;
    const hackContent = hack.content as TextContent;
    const callOffset = hackContent.text.indexOf("@RETURN_1");
    const instructionOffset = hackContent.text.indexOf("M=M+1", callOffset);
    const hackInstructionId = hackContent.fragmentMappings.find(
      (fragmentMapping) =>
        graphIndices.fragmentById.get(fragmentMapping.fragmentId)?.type ===
          FragmentType.C_INSTRUCTION &&
        fragmentMapping.ranges.some((textRange) => textRange.startOffset === instructionOffset),
    )!.fragmentId;
    const binaryWordId = [
      ...resolveRelatedFragments(graphIndices, hackInstructionId).directFragmentIds,
    ].find(
      (fragmentId) =>
        graphIndices.fragmentById.get(fragmentId)?.type === FragmentType.BINARY_INSTRUCTION,
    )!;
    const binaryFieldId = graphIndices.childrenByFragmentId.get(binaryWordId)![0];
    const hackBlockId = graphIndices.parentByFragmentId.get(hackInstructionId)!;
    const vmCommandId = [
      ...resolveRelatedFragments(graphIndices, hackBlockId).directFragmentIds,
    ].find(
      (fragmentId) =>
        graphIndices.fragmentById.get(fragmentId)?.type === FragmentType.FUNCTION_CALL_INSTRUCTION,
    )!;
    const vmBlockId = graphIndices.parentByFragmentId.get(vmCommandId)!;
    expect(vmBlockId).toBeDefined();

    const select = (clickedFragmentId: string, selectedFragmentId: string): string =>
      getNextSelectedFragmentId(
        clickedFragmentId,
        selectedFragmentId,
        graphIndices.parentByFragmentId,
        resolveRelatedFragments(graphIndices, selectedFragmentId).directFragmentIds,
        graphIndices,
      );

    expect(select(binaryFieldId, binaryFieldId)).toBe(binaryWordId);
    expect(select(binaryFieldId, binaryWordId)).toBe(hackBlockId);
    expect(resolveRelatedFragments(graphIndices, hackBlockId).directFragmentIds).toContain(
      binaryWordId,
    );
    expect(select(binaryFieldId, hackBlockId)).toBe(vmBlockId);
  });

  it("keeps a single Hack line's VM command contextual while its binary word stays direct", () => {
    const hack = trace.representations.find((representation) => representation.stage === "HACK")!;
    const vm = trace.representations.find(
      (representation) =>
        representation.stage === "VM" && representation.sourceFile === "Main.jack",
    )!;
    const hackContent = hack.content as TextContent;
    const vmContent = vm.content as TextContent;
    const depths = resolveFragmentDepths(graphIndices);
    const hackLineOffset = hackContent.text.indexOf("M=M+1");
    const hackLine = hackContent.fragmentMappings.find(
      (fragmentMapping) =>
        graphIndices.fragmentById.get(fragmentMapping.fragmentId)?.type ===
          FragmentType.C_INSTRUCTION &&
        fragmentMapping.ranges.some((textRange) => textRange.startOffset === hackLineOffset),
    )!.fragmentId;
    const vmCommand = new FragmentRangeIndex(vmContent, depths).findMostSpecificFragmentIdAt(
      vmContent.text.indexOf("function Main.compute 0"),
    )!;
    const related = resolveRelatedFragments(graphIndices, hackLine);

    expect(related.contextualFragmentIds).toContain(vmCommand);
    expect(related.directFragmentIds).not.toContain(vmCommand);
    const binaryWords = [...related.directFragmentIds].filter(
      (fragmentId) => graphIndices.representationByFragmentId.get(fragmentId)?.stage === "BINARY",
    );
    expect(binaryWords).toHaveLength(1);

    const wholeCommand = resolveRelatedFragments(graphIndices, vmCommand);
    expect(wholeCommand.directFragmentIds).toContain(hackLine);
    expect(wholeCommand.directFragmentIds).toContain(binaryWords[0]);
    expect(wholeCommand.contextualFragmentIds).not.toContain(hackLine);
  });
  it("maps a selected Hack computation to its binary field", () => {
    const hack = trace.representations.find((representation) => representation.stage === "HACK")!;
    const hackContent = hack.content as TextContent;
    const computationOffset = hackContent.text.indexOf("M=M+1") + 2;
    const computationId = new FragmentRangeIndex(
      hackContent,
      resolveFragmentDepths(graphIndices),
    ).findMostSpecificFragmentIdAt(computationOffset)!;
    expect(graphIndices.fragmentById.get(computationId)?.type).toBe(FragmentType.HACK_COMP);
    const related = resolveRelatedFragments(graphIndices, computationId);
    const binaryField = [...related.directFragmentIds].find(
      (fragmentId) => graphIndices.fragmentById.get(fragmentId)?.type === FragmentType.BINARY_COMP,
    );
    expect(binaryField).toBeDefined();
    const binaryContent = trace.representations.find(
      (representation) => representation.stage === "BINARY",
    )!.content as TextContent;
    const binaryRange = binaryContent.fragmentMappings.find(
      (fragmentMapping) => fragmentMapping.fragmentId === binaryField,
    )!.ranges[0];
    expect(binaryContent.text.slice(binaryRange.startOffset, binaryRange.endOffset + 1)).toBe(
      "1110111",
    );
  });
  it.each([twoFilesResponse, bootstrapResponse, osResponse])(
    "accepts complete real HTTP trace contents",
    (response) => {
      const compiled = deserializeCompilationTrace(JSON.stringify(response.trace));
      expect(
        new Set(compiled.representations.map((representation) => representation.stage)),
      ).toEqual(
        new Set(["JACK", "AST", "OPTIMIZED_AST", "OPTIMIZED_JACK", "VM", "HACK", "BINARY"]),
      );
      const binary = compiled.representations.at(-1)!;
      expect(binary.sourceFile).toBeUndefined();
      expect(
        (binary.content as TextContent).text
          .trim()
          .split("\n")
          .every((word) => /^[01]{16}$/.test(word)),
      ).toBe(true);
    },
  );

  it("traces literal 2 to its binary address word without selecting literal 3", () => {
    const source = trace.representations.find(
      (representation) =>
        representation.stage === "JACK" && representation.sourceFile === "Helper.jack",
    )!;
    const content = source.content as TextContent;
    const literalOffset = content.text.indexOf("2 + 3");
    const fragmentId = new FragmentRangeIndex(
      content,
      resolveFragmentDepths(graphIndices),
    ).findMostSpecificFragmentIdAt(literalOffset)!;
    expect(graphIndices.fragmentById.get(fragmentId)?.type).toBe("INTEGER_CONSTANT");
    const related = traverseRepresentationsBreadthFirst(fragmentId, graphIndices).fragments;
    const binary = trace.representations.find(
      (representation) => representation.stage === "BINARY",
    )!.content as TextContent;
    const words = binary.fragmentMappings
      .filter((fragmentMapping) => related.has(fragmentMapping.fragmentId))
      .flatMap((fragmentMapping) =>
        fragmentMapping.ranges.map((textRange) =>
          binary.text.slice(textRange.startOffset, textRange.endOffset + 1),
        ),
      );
    expect(words).toContain("0000000000000010");
    expect(words).not.toContain("0000000000000011");
  });

  it.each(["OPTIMIZED_JACK", "VM"])(
    "selecting literal 2 in %s reaches both branches through binary without selecting literal 3",
    (startingStage) => {
      const startingRepresentation = trace.representations.find(
        (representation) =>
          representation.stage === startingStage && representation.sourceFile === "Helper.jack",
      )!;
      const startingContent = startingRepresentation.content as TextContent;
      const selectedOffset = startingContent.text.indexOf(
        startingStage === "VM" ? "push constant 2" : "2 + 3",
      );
      const selectedFragmentId = new FragmentRangeIndex(
        startingContent,
        resolveFragmentDepths(graphIndices),
      ).findMostSpecificFragmentIdAt(selectedOffset)!;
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
              representation.sourceFile === "Helper.jack" ||
              representation.stage === "HACK" ||
              representation.stage === "BINARY",
          )
          .map((representation) => representation.id),
      );
      expect(reachedRepresentationIds).toEqual(expectedRepresentationIds);

      for (const helperRepresentation of trace.representations.filter(
        (representation) =>
          representation.sourceFile === "Helper.jack" && "text" in representation.content,
      )) {
        const textContent = helperRepresentation.content as TextContent;
        const siblingOffset = textContent.text.indexOf(
          helperRepresentation.stage === "VM" ? "push constant 3" : "3",
        );
        expect(siblingOffset).toBeGreaterThanOrEqual(0);
        const siblingFragmentId = new FragmentRangeIndex(
          textContent,
          resolveFragmentDepths(graphIndices),
        ).findMostSpecificFragmentIdAt(siblingOffset)!;
        expect(siblingFragmentId).toBeDefined();
        expect(relatedFragments.directFragmentIds.has(siblingFragmentId)).toBe(false);
        expect(relatedFragments.contextualFragmentIds.has(siblingFragmentId)).toBe(false);
      }
      for (const fragmentId of [
        ...relatedFragments.directFragmentIds,
        ...relatedFragments.contextualFragmentIds,
      ]) {
        expect(graphIndices.representationByFragmentId.get(fragmentId)!.sourceFile).not.toBe(
          "Main.jack",
        );
      }
    },
  );

  it("file focus follows the call sequence without claiming the called function body", () => {
    const mainFragments = resolveRepresentationFragments(
      trace.representations.filter((representation) => representation.sourceFile === "Main.jack"),
      graphIndices,
    );
    const helperFragments = resolveRepresentationFragments(
      trace.representations.filter((representation) => representation.sourceFile === "Helper.jack"),
      graphIndices,
    );
    const binaryRepresentation = trace.representations.find(
      (representation) => representation.stage === "BINARY",
    )!;
    const mainWords = binaryRepresentation.fragments.filter((fragment) =>
      mainFragments.has(fragment.id),
    );
    const helperWords = binaryRepresentation.fragments.filter((fragment) =>
      helperFragments.has(fragment.id),
    );
    expect(mainWords.length).toBeGreaterThan(0);
    expect(helperWords.length).toBeGreaterThan(0);
    expect(mainWords.some((fragment) => helperFragments.has(fragment.id))).toBe(false);
    const binaryContent = binaryRepresentation.content as TextContent;
    const mutedRanges = resolveMutedTextRanges(binaryContent, mainFragments);
    const helperWordMapping = binaryContent.fragmentMappings.find(
      (fragmentMapping) => fragmentMapping.fragmentId === helperWords[0].id,
    )!;
    expect(
      mutedRanges.some(
        (textRange) =>
          textRange.startOffset <= helperWordMapping.ranges[0].startOffset &&
          textRange.endOffset >= helperWordMapping.ranges[0].endOffset,
      ),
    ).toBe(true);
  });

  it("bootstrap and OS stay outside submitted file ownership", () => {
    for (const response of [bootstrapResponse, osResponse]) {
      const compiled = deserializeCompilationTrace(JSON.stringify(response.trace));
      const indices = buildGraphIndices(compiled);
      const sourceFile = compiled.representations[0].sourceFile!;
      const owned = resolveRepresentationFragments(
        compiled.representations.filter(
          (representation) => representation.sourceFile === sourceFile,
        ),
        indices,
      );
      const supportingVm = compiled.representations.filter(
        (representation) => representation.stage === "VM" && !representation.sourceFile,
      );
      expect(supportingVm.length).toBeGreaterThan(0);
      expect(
        supportingVm
          .flatMap((representation) => representation.fragments)
          .some((fragment) => owned.has(fragment.id)),
      ).toBe(false);
    }
  });

  it("keeps stack initialization readable only when the bootstrap tab is focused", () => {
    const compiledTrace = deserializeCompilationTrace(JSON.stringify(bootstrapResponse.trace));
    const bootstrapVm = compiledTrace.representations.find(
      (representation) => representation.id === "VM_BOOTSTRAP",
    )!;
    const focusedIndices = buildGraphIndices(compiledTrace);
    const bootstrapFragments = resolveRepresentationFragments([bootstrapVm], focusedIndices);
    const sourceFragments = resolveRepresentationFragments(
      compiledTrace.representations.filter(
        (representation) => representation.sourceFile === "Main.jack",
      ),
      focusedIndices,
    );
    for (const stage of ["HACK", "BINARY"]) {
      const machineContent = compiledTrace.representations.find(
        (representation) => representation.stage === stage,
      )!.content as TextContent;
      expect(resolveMutedTextRanges(machineContent, bootstrapFragments)).not.toContainEqual(
        expect.objectContaining({ startOffset: 0 }),
      );
      expect(resolveMutedTextRanges(machineContent, sourceFragments)).toContainEqual(
        expect.objectContaining({ startOffset: 0 }),
      );
    }
  });
});
