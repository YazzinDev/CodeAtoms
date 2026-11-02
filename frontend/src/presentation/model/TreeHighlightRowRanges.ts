import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { ProjectedTreeNode } from "../../application/services/TreeRowProjectionService";

/** Row intervals include the start and exclude the end so adjacent blocks share one boundary. */
export interface TreeRowRange {
  readonly startRowIndex: number;
  readonly endRowIndex: number;
}

/** Indexes subtree boundaries once so selection changes do not walk ancestor paths. */
export function indexTreeSubtreeRowRanges(
  projectedTreeRows: readonly ProjectedTreeNode[],
): ReadonlyMap<FragmentId, TreeRowRange> {
  const subtreeRowRangesByFragmentId = new Map<FragmentId, TreeRowRange>();
  const followingRowIndices: number[] = [];

  for (let rowIndex = projectedTreeRows.length - 1; rowIndex >= 0; rowIndex--) {
    const projectedTreeRow = projectedTreeRows[rowIndex];
    // Deeper rows belong to this subtree. Its boundary is the next peer or ancestor.
    while (
      followingRowIndices.length > 0 &&
      projectedTreeRows[followingRowIndices.at(-1)!].depth > projectedTreeRow.depth
    ) {
      followingRowIndices.pop();
    }
    subtreeRowRangesByFragmentId.set(projectedTreeRow.node.fragmentId, {
      startRowIndex: rowIndex,
      endRowIndex: followingRowIndices.at(-1) ?? projectedTreeRows.length,
    });
    followingRowIndices.push(rowIndex);
  }

  return subtreeRowRangesByFragmentId;
}

/** Joins touching subtrees so each connected highlight has only one outer edge. */
export function collectTreeHighlightRowRanges(
  subtreeRowRangesByFragmentId: ReadonlyMap<FragmentId, TreeRowRange>,
  highlightedFragmentIds: ReadonlySet<FragmentId>,
): readonly TreeRowRange[] {
  const selectedSubtreeRowRanges: TreeRowRange[] = [...highlightedFragmentIds].flatMap(
    (fragmentId): TreeRowRange[] => {
      const subtreeRowRange = subtreeRowRangesByFragmentId.get(fragmentId);
      return subtreeRowRange ? [subtreeRowRange] : [];
    },
  );
  selectedSubtreeRowRanges.sort(
    (firstRowRange, secondRowRange) => firstRowRange.startRowIndex - secondRowRange.startRowIndex,
  );
  const mergedHighlightRowRanges: TreeRowRange[] = [];

  for (const subtreeRowRange of selectedSubtreeRowRanges) {
    const precedingRowRange = mergedHighlightRowRanges.at(-1);
    // Unmarked rows separate boxes even when the selected nodes share an ancestor.
    if (!precedingRowRange || subtreeRowRange.startRowIndex > precedingRowRange.endRowIndex) {
      mergedHighlightRowRanges.push(subtreeRowRange);
      continue;
    }
    mergedHighlightRowRanges[mergedHighlightRowRanges.length - 1] = {
      startRowIndex: precedingRowRange.startRowIndex,
      endRowIndex: Math.max(precedingRowRange.endRowIndex, subtreeRowRange.endRowIndex),
    };
  }

  return mergedHighlightRowRanges;
}
