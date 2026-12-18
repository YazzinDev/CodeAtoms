import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import originalTraceJson from "../../../../backend/src/test/resources/jack-programs/fragment-selection/IndexedArrayUpdate.unoptimized.expected.json";
import optimizedTraceJson from "../../../../backend/src/test/resources/jack-programs/fragment-selection/IndexedArrayUpdate.constant-folding.expected.json";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import { getNextSelectedFragmentId } from "../../../src/application/services/FragmentSelectionService";
import { FragmentRangeIndex } from "../../../src/presentation/codemirror/content/FragmentRangeIndex";
import {
  fragmentHighlightExtension,
  setFragmentHighlights,
} from "../../../src/presentation/codemirror/highlighting/fragmentHighlightExtension";
import { JackFragmentType } from "../../../src/domain/model/fragment/JackFragmentType";
import { AstFragmentType } from "../../../src/domain/model/fragment/AstFragmentType";
import { VmFragmentType } from "../../../src/domain/model/fragment/VmFragmentType";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import type { TextContent } from "../../../src/domain/model/representation/content/TextContent";
import type { TreeContent } from "../../../src/domain/model/representation/content/TreeContent";
import type { TraversalResult } from "../../../src/domain/model/navigation/TraversalResult";

const scenarios = [
  { name: "original AST", serializedTrace: originalTraceJson },
  { name: "optimized AST", serializedTrace: optimizedTraceJson },
];

describe.each(scenarios)("compiler fragment selection with $name", ({ serializedTrace }) => {
  const trace = deserializeCompilationTrace(JSON.stringify(serializedTrace));
  const graphIndices = buildGraphIndices(trace);
  const vmRepresentation = trace.representations.find(
    (representation) => representation.displayName === "VM",
  )!;
  const vmContent = vmRepresentation.content as TextContent;
  const finalAst = trace.representations
    .filter(
      (representation) =>
        representation.displayName === "AST" || representation.displayName === "Optimized AST",
    )
    .at(-1)!;
  const finalAstIds = new Set(finalAst.fragments.map((fragment) => fragment.id));
  const vmRangesByFragmentId = new Map(
    vmContent.fragmentTextMappings.map((fragmentMapping) => [
      fragmentMapping.fragmentId,
      fragmentMapping.ranges,
    ]),
  );

  /** Finds the final AST node's fragment ID by its displayed label, independent of generated IDs. */
  function findAstFragmentIdByLabel(astNodeLabel: string): FragmentId {
    const nodesToVisit = [(finalAst.content as TreeContent).root];
    while (nodesToVisit.length > 0) {
      const candidateNode = nodesToVisit.pop()!;
      if (candidateNode.label === astNodeLabel) {
        return candidateNode.fragmentId;
      }
      nodesToVisit.push(...candidateNode.children);
    }
    throw new Error(`Missing AST label: ${astNodeLabel}`);
  }

  /** Returns the ID of the VM group directly mapped from the given AST fragment. */
  function findVmGroupIdForAstFragment(astFragmentId: FragmentId): FragmentId {
    return graphIndices.outgoingRelations
      .get(astFragmentId)!
      .filter((relation) => relation.type === RelationType.MAPS_TO)
      .flatMap((relation) => [...relation.targets])
      .find(
        (fragmentId) =>
          graphIndices.fragmentById.get(fragmentId)?.type === VmFragmentType.VM_INSTRUCTION_BLOCK,
      )!;
  }

  /** Returns the VM text in each fragment range so tests can check which instructions are included. */
  function readVmTextForFragmentRanges(fragmentId: FragmentId): string[] {
    return vmRangesByFragmentId
      .get(fragmentId)!
      .map((textRange) => vmContent.text.slice(textRange.startOffset, textRange.endOffset + 1));
  }

  /** Returns the fragment ID of the matching VM instruction within any of the group's text ranges. */
  function findVmInstructionFragmentIdInGroup(
    instructionText: string,
    vmGroupId: FragmentId,
  ): FragmentId {
    const groupRanges = vmRangesByFragmentId.get(vmGroupId)!;
    return vmRepresentation.fragments.find((fragment) => {
      // Skip groups and instructions whose text does not match the requested instruction.
      if (
        fragment.type === VmFragmentType.VM_INSTRUCTION_BLOCK ||
        readVmTextForFragmentRanges(fragment.id)[0] !== instructionText
      ) {
        return false;
      }

      // Match the occurrence inside this group, since the same command may appear elsewhere.
      const instructionRange = vmRangesByFragmentId.get(fragment.id)![0];
      return groupRanges.some(
        (groupRange) =>
          groupRange.startOffset <= instructionRange.startOffset &&
          groupRange.endOffset >= instructionRange.endOffset,
      );
    })!.id;
  }

  /** Selects direct traversal matches in the final AST, excluding matches in earlier states. */
  function selectDirectFinalAstFragmentIds(selection: TraversalResult): FragmentId[] {
    return [...selection.fragments].filter((fragmentId) => finalAstIds.has(fragmentId));
  }

  /** Selects contextual traversal matches in the final AST, excluding matches in earlier states. */
  function selectContextualFinalAstFragmentIds(selection: TraversalResult): FragmentId[] {
    return [...selection.contextualFragments].filter((fragmentId) => finalAstIds.has(fragmentId));
  }

  it.each(["function IndexedArrayUpdate.run 2", "push argument 0", "pop pointer 0"])(
    "%s reaches only the subroutine as context until expanded",
    (command) => {
      const subroutineId = findAstFragmentIdByLabel("Method IndexedArrayUpdate.run");
      const subroutineGroup = findVmGroupIdForAstFragment(subroutineId);
      const instructionId = findVmInstructionFragmentIdInGroup(command, subroutineGroup);
      const selection = traverseRepresentationsBreadthFirst(instructionId, graphIndices);
      expect(selectDirectFinalAstFragmentIds(selection)).toEqual([]);
      expect(selectContextualFinalAstFragmentIds(selection)).toEqual([subroutineId]);
      const expandedId = getNextSelectedFragmentId(
        instructionId,
        instructionId,
        graphIndices.parentByFragmentId,
        selection.fragments,
        graphIndices,
      );
      expect(expandedId).toBe(subroutineGroup);
      expect(
        selectDirectFinalAstFragmentIds(
          traverseRepresentationsBreadthFirst(expandedId, graphIndices),
        ),
      ).toEqual([subroutineId]);
    },
  );

  it("expands a discarded call result to its Do group and AST node", () => {
    const doId = findAstFragmentIdByLabel("Do");
    const doGroup = findVmGroupIdForAstFragment(doId);
    const discardId = findVmInstructionFragmentIdInGroup("pop temp 0", doGroup);
    const selection = traverseRepresentationsBreadthFirst(discardId, graphIndices);
    expect(selectDirectFinalAstFragmentIds(selection)).toEqual([]);
    expect(selectContextualFinalAstFragmentIds(selection)).toEqual([doId]);
    expect(
      getNextSelectedFragmentId(
        discardId,
        discardId,
        graphIndices.parentByFragmentId,
        selection.fragments,
        graphIndices,
      ),
    ).toBe(doGroup);
    expect(
      selectDirectFinalAstFragmentIds(traverseRepresentationsBreadthFirst(doGroup, graphIndices)),
    ).toEqual([doId]);
  });

  it("keeps calls with arguments and returns with expressions contextual to their AST nodes", () => {
    const callId = findAstFragmentIdByLabel("Call IndexedArrayUpdate.consume");
    const callInstruction = findVmInstructionFragmentIdInGroup(
      "call IndexedArrayUpdate.consume 2",
      findVmGroupIdForAstFragment(callId),
    );
    const callSelection = traverseRepresentationsBreadthFirst(callInstruction, graphIndices);
    expect(selectDirectFinalAstFragmentIds(callSelection)).toEqual([]);
    expect(selectContextualFinalAstFragmentIds(callSelection)).toEqual([callId]);
    const returnInstruction = findVmInstructionFragmentIdInGroup(
      "return",
      findVmGroupIdForAstFragment(findAstFragmentIdByLabel("Method IndexedArrayUpdate.consume")),
    );
    const returnSelection = traverseRepresentationsBreadthFirst(returnInstruction, graphIndices);
    expect(selectDirectFinalAstFragmentIds(returnSelection)).toEqual([]);
    expect(
      selectContextualFinalAstFragmentIds(returnSelection).map(
        (fragmentId) => graphIndices.fragmentById.get(fragmentId)!.type,
      ),
    ).toEqual([AstFragmentType.RETURN_STATEMENT_NODE]);
  });

  it("selects both target ranges together without the right-hand array expression", () => {
    const targetId = findAstFragmentIdByLabel("Target data");
    const targetGroup = findVmGroupIdForAstFragment(targetId);
    const expectedTargetText = [
      "push this 0\npush argument 1\npush constant 1\nadd\nadd",
      "pop temp 0\npop pointer 1\npush temp 0\npop that 0",
    ];
    expect(readVmTextForFragmentRanges(targetGroup)).toEqual(expectedTargetText);
    const pointerInstruction = findVmInstructionFragmentIdInGroup("pop pointer 1", targetGroup);
    const pointerSelection = traverseRepresentationsBreadthFirst(pointerInstruction, graphIndices);
    expect(selectDirectFinalAstFragmentIds(pointerSelection)).toEqual([]);
    expect(selectContextualFinalAstFragmentIds(pointerSelection)).toEqual([targetId]);
    expect(
      getNextSelectedFragmentId(
        pointerInstruction,
        pointerInstruction,
        graphIndices.parentByFragmentId,
        pointerSelection.fragments,
        graphIndices,
      ),
    ).toBe(targetGroup);
    expect(
      selectDirectFinalAstFragmentIds(
        traverseRepresentationsBreadthFirst(targetGroup, graphIndices),
      ),
    ).toEqual([targetId]);

    const highlightField = fragmentHighlightExtension(vmContent);
    const editorState = EditorState.create({ doc: vmContent.text, extensions: [highlightField] });
    const selectedState = editorState.update({
      effects: setFragmentHighlights.of({
        selectedDirectFragmentIds: new Set([targetGroup]),
        selectedContextualFragmentIds: new Set(),
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(),
        keyboardPreviewFragmentId: null,
      }),
    }).state;
    expect(
      selectedState
        .field(highlightField)
        .selectedDirectBoxes.map((textRange) => vmContent.text.slice(textRange.from, textRange.to)),
    ).toEqual(expectedTargetText);
  });

  it("keeps array read helpers contextual and their index operand direct", () => {
    const arrayId = findAstFragmentIdByLabel("Array data");
    const arrayGroup = findVmGroupIdForAstFragment(arrayId);
    const pointerInstruction = findVmInstructionFragmentIdInGroup("pop pointer 1", arrayGroup);
    const pointerSelection = traverseRepresentationsBreadthFirst(pointerInstruction, graphIndices);
    expect(selectDirectFinalAstFragmentIds(pointerSelection)).toEqual([]);
    expect(selectContextualFinalAstFragmentIds(pointerSelection)).toEqual([arrayId]);
    const indexInstruction = findVmInstructionFragmentIdInGroup("push argument 2", arrayGroup);
    const indexSelection = traverseRepresentationsBreadthFirst(indexInstruction, graphIndices);
    expect(
      selectDirectFinalAstFragmentIds(indexSelection).map(
        (fragmentId) => graphIndices.fragmentById.get(fragmentId)!.type,
      ),
    ).toEqual([AstFragmentType.VARIABLE_REFERENCE_NODE]);
  });

  it.each(["if-goto IF_TRUE_0", "goto WHILE_TEST_1"])(
    "%s reaches its control-flow construct as context",
    (command) => {
      const expectedAst = findAstFragmentIdByLabel(command.startsWith("if-goto") ? "If" : "While");
      const instructionId = findVmInstructionFragmentIdInGroup(
        command,
        findVmGroupIdForAstFragment(expectedAst),
      );
      const selection = traverseRepresentationsBreadthFirst(instructionId, graphIndices);
      expect(selectDirectFinalAstFragmentIds(selection)).toEqual([]);
      expect(selectContextualFinalAstFragmentIds(selection)).toEqual([expectedAst]);
    },
  );

  it("maps the complete class to the complete module", () => {
    const classId = findAstFragmentIdByLabel("Class IndexedArrayUpdate");
    const moduleGroup = findVmGroupIdForAstFragment(classId);
    expect(readVmTextForFragmentRanges(moduleGroup)).toEqual([vmContent.text]);
    expect(
      traverseRepresentationsBreadthFirst(classId, graphIndices).fragments.has(moduleGroup),
    ).toBe(true);
  });

  it("selects local declarations from their keyword without directly selecting the subroutine", () => {
    const jackContent = trace.representations.find(
      (representation) => representation.displayName === "Jack",
    )!.content as TextContent;
    const declarationId = new FragmentRangeIndex(jackContent).findMostSpecificFragmentIdAt(
      jackContent.text.indexOf("var int"),
    )!;
    expect(graphIndices.fragmentById.get(declarationId)!.type).toBe(JackFragmentType.LOCAL_VAR_DEC);
    const selection = traverseRepresentationsBreadthFirst(declarationId, graphIndices);
    expect(new Set(selectDirectFinalAstFragmentIds(selection))).toEqual(
      new Set([
        findAstFragmentIdByLabel("Local int first"),
        findAstFragmentIdByLabel("Local int second"),
      ]),
    );
  });

  it("maps calls without arguments or a receiver directly to their AST call", () => {
    const callId = findAstFragmentIdByLabel("Call IndexedArrayUpdate.folded");
    const moduleGroup = findVmGroupIdForAstFragment(
      findAstFragmentIdByLabel("Class IndexedArrayUpdate"),
    );
    const callInstruction = findVmInstructionFragmentIdInGroup(
      "call IndexedArrayUpdate.folded 0",
      moduleGroup,
    );
    expect(
      selectDirectFinalAstFragmentIds(
        traverseRepresentationsBreadthFirst(callInstruction, graphIndices),
      ),
    ).toEqual([callId]);
  });
});
