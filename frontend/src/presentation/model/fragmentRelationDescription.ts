import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import type { TreeNode } from "../../domain/model/representation/content/TreeNode";

export interface FragmentRelationStates {
  readonly selectedDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly selectedContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
}

/** Describes the same direct and contextual states used by the visual highlight layers. */
export function describeFragmentRelations(
  fragmentId: FragmentId,
  relations: FragmentRelationStates,
  includePreview: boolean,
): string {
  const descriptions: string[] = [];
  if (relations.selectedDirectFragmentIds.has(fragmentId)) {
    descriptions.push("Direct transformation");
  }
  if (relations.selectedContextualFragmentIds.has(fragmentId)) {
    descriptions.push("Contextual relation");
  }
  if (includePreview && relations.previewDirectFragmentIds.has(fragmentId)) {
    descriptions.push("Direct transformation preview");
  }
  if (includePreview && relations.previewContextualFragmentIds.has(fragmentId)) {
    descriptions.push("Contextual relation preview");
  }
  return descriptions.join(". ");
}

/** Finds a concise name for the selected fragment without exposing internal identifiers. */
export function describeSelectedFragment(
  fragmentId: FragmentId,
  graphIndices: GraphIndices,
): string {
  const representation = graphIndices.representationByFragmentId.get(fragmentId);
  if (representation === undefined) {
    return "Fragment";
  }
  const content = representation.content;
  let fragmentLabel = "";
  if ("text" in content) {
    const mapping = content.fragmentTextMappings.find(
      (candidate) => candidate.fragmentId === fragmentId,
    );
    const firstRange = mapping?.ranges[0];
    if (firstRange) {
      fragmentLabel = content.text
        .slice(firstRange.startOffset, firstRange.endOffset + 1)
        .replace(/\s+/g, " ")
        .trim();
    }
  } else {
    const pendingNodes: TreeNode[] = [...content.roots];
    while (pendingNodes.length > 0) {
      const candidate = pendingNodes.pop()!;
      if (candidate.fragmentId === fragmentId) {
        fragmentLabel = candidate.label;
        break;
      }
      for (const child of candidate.children) {
        pendingNodes.push(child);
      }
    }
  }
  const fallbackLabel =
    graphIndices.fragmentById.get(fragmentId)?.type.replaceAll("_", " ").toLowerCase() ??
    "fragment";
  const shortLabel =
    fragmentLabel.length > 100 ? `${fragmentLabel.slice(0, 97)}...` : fragmentLabel;
  return `${representation.displayName ?? representation.stage}: ${shortLabel || fallbackLabel}`;
}
