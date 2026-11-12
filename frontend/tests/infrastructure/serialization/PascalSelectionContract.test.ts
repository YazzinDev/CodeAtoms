import { describe, expect, it } from "vitest";
import response from "../../fixtures/live-compilation/pascal-selection/response.json";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { resolveFragmentDepths } from "../../../src/application/services/TraceFocusService";
import { FragmentRangeIndex } from "../../../src/presentation/codemirror/content/FragmentRangeIndex";
import { resolveRelatedFragments } from "../../../src/presentation/hooks/useRelatedFragmentIds";
import type { TextContent } from "../../../src/domain/model/representation/content/TextContent";
import type { TreeContent } from "../../../src/domain/model/representation/content/TreeContent";
import type { TreeNode } from "../../../src/domain/model/representation/content/TreeNode";

describe("Pascal source selection across the complete parse tree", () => {
  it.each([
    { sourceText: "x > 1", sourceOffset: 2, expectedJasmin: "if_icmpgt L0" },
    { sourceText: "x > 1", sourceOffset: 0, expectedJasmin: "getstatic selection/x I" },
    { sourceText: "x > 1", sourceOffset: 4, expectedJasmin: "ldc 1" },
    { sourceText: "x + 2", sourceOffset: 2, expectedJasmin: "iadd" },
    { sourceText: "x + 2", sourceOffset: 4, expectedJasmin: "ldc 2" },
    { sourceText: "x := 1", sourceOffset: 0, expectedJasmin: "putstatic selection/x I" },
  ])(
    "selects only $expectedJasmin for $sourceText",
    ({ sourceText, sourceOffset, expectedJasmin }) => {
      const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
      const graphIndices = buildGraphIndices(trace);
      const sourceRepresentation = trace.representations.find(
        (representation) => representation.displayName === "Pascal",
      )!;
      const jasminRepresentation = trace.representations.find(
        (representation) => representation.displayName === "Jasmin",
      )!;
      const sourceContent = sourceRepresentation.content as TextContent;
      const jasminContent = jasminRepresentation.content as TextContent;
      const sourcePosition = sourceContent.text.indexOf(sourceText) + sourceOffset;
      const selectedFragmentId = new FragmentRangeIndex(
        sourceContent,
        resolveFragmentDepths(graphIndices),
      ).findMostSpecificFragmentIdAt(sourcePosition)!;
      const relatedFragments = resolveRelatedFragments(graphIndices, selectedFragmentId);
      const directJasmin = jasminContent.fragmentTextMappings
        .filter((fragmentMapping) =>
          relatedFragments.directFragmentIds.has(fragmentMapping.fragmentId),
        )
        .flatMap((fragmentMapping) => fragmentMapping.ranges)
        .map((textRange) =>
          jasminContent.text.slice(textRange.startOffset, textRange.endOffset + 1).trim(),
        );
      const contextualJasmin = jasminContent.fragmentTextMappings.filter((fragmentMapping) =>
        relatedFragments.contextualFragmentIds.has(fragmentMapping.fragmentId),
      );

      expect(directJasmin).toEqual([expectedJasmin]);
      expect(contextualJasmin).toEqual([]);
    },
  );

  it.each([
    { nodeLabel: ">", expectedJasmin: "if_icmpgt L0" },
    { nodeLabel: "x", expectedJasmin: "getstatic selection/x I" },
    { nodeLabel: "1", expectedJasmin: "ldc 1" },
    { nodeLabel: "Operator +", expectedJasmin: "iadd" },
    { nodeLabel: "2", expectedJasmin: "ldc 2" },
  ])("maps parse-tree terminal $nodeLabel to $expectedJasmin", ({ nodeLabel, expectedJasmin }) => {
    const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
    const graphIndices = buildGraphIndices(trace);
    const treeRepresentation = trace.representations.find(
      (representation) => representation.displayName === "Parse Tree",
    )!;
    const jasminRepresentation = trace.representations.find(
      (representation) => representation.displayName === "Jasmin",
    )!;
    const treeContent = treeRepresentation.content as TreeContent;
    const jasminContent = jasminRepresentation.content as TextContent;
    const selectedTreeNode = findTreeNodeByLabel(treeContent.roots, nodeLabel)!;
    const relatedFragments = resolveRelatedFragments(graphIndices, selectedTreeNode.fragmentId);
    const directJasmin = jasminContent.fragmentTextMappings
      .filter((fragmentMapping) =>
        relatedFragments.directFragmentIds.has(fragmentMapping.fragmentId),
      )
      .flatMap((fragmentMapping) => fragmentMapping.ranges)
      .map((textRange) =>
        jasminContent.text.slice(textRange.startOffset, textRange.endOffset + 1).trim(),
      );
    const contextualJasmin = jasminContent.fragmentTextMappings.filter((fragmentMapping) =>
      relatedFragments.contextualFragmentIds.has(fragmentMapping.fragmentId),
    );

    expect(directJasmin).toEqual([expectedJasmin]);
    expect(contextualJasmin).toEqual([]);
  });
});

/** Finds the displayed occurrence used to exercise tree selection. */
function findTreeNodeByLabel(
  treeNodes: readonly TreeNode[],
  nodeLabel: string,
): TreeNode | undefined {
  for (const treeNode of treeNodes) {
    if (treeNode.label === nodeLabel) {
      return treeNode;
    }
    const matchingNode = findTreeNodeByLabel(treeNode.children, nodeLabel);
    if (matchingNode !== undefined) {
      return matchingNode;
    }
  }
  return undefined;
}
