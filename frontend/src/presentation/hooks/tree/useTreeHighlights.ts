import { useMemo } from "react";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";
import {
  collectTreeHighlightRowRanges,
  type TreeRowRange,
} from "../../model/TreeHighlightRowRanges";
import type { RelatedFragments } from "../useRelatedFragmentIds";

export interface TreeHighlight {
  readonly ranges: readonly TreeRowRange[];
  readonly highlightKind:
    | "direct"
    | "contextual"
    | "preview-direct"
    | "preview-contextual"
    | "navigation"
    | "optimization-change";
  readonly optimizationChangeClassName?: string;
}

interface TreeHighlightInputs {
  readonly selected: RelatedFragments;
  readonly preview: RelatedFragments;
  readonly navigationFragmentId: FragmentId | null;
  readonly change?: OptimizationChangeHighlight;
}

/** Builds the overlay order and keeps the text style of each row aligned with its background. */
export function useTreeHighlights(
  subtrees: ReadonlyMap<FragmentId, TreeRowRange>,
  { selected, preview, navigationFragmentId, change }: TreeHighlightInputs,
) {
  const directRows = useHighlightRows(subtrees, selected.directFragmentIds);
  const contextualRows = useHighlightRows(subtrees, selected.contextualFragmentIds);
  const previewDirectRows = useHighlightRows(subtrees, preview.directFragmentIds);
  const previewContextRows = useHighlightRows(subtrees, preview.contextualFragmentIds);
  const changedRows = useHighlightRows(subtrees, change?.changedFragmentIds);
  const navigationRows = useMemo(() => {
    const subtree = navigationFragmentId === null ? undefined : subtrees.get(navigationFragmentId);
    return subtree ? [subtree] : [];
  }, [subtrees, navigationFragmentId]);

  const layers: TreeHighlight[] = [
    { highlightKind: "preview-contextual", ranges: previewContextRows },
    { highlightKind: "preview-direct", ranges: previewDirectRows },
    { highlightKind: "direct", ranges: directRows },
    { highlightKind: "contextual", ranges: contextualRows },
  ];

  // The change background stays below the selection and preview layers.
  if (change) {
    layers.unshift({
      highlightKind: "optimization-change",
      ranges: changedRows,
      optimizationChangeClassName: change.className,
    });
  }

  // The keyboard outline stays visible above every other highlight.
  if (navigationFragmentId !== null) {
    layers.push({ highlightKind: "navigation", ranges: navigationRows });
  }

  return {
    layers,
    isDirect: (rowIndex: number) => includesRow(directRows, rowIndex),
    changeClassName: (rowIndex: number) =>
      includesRow(changedRows, rowIndex) ? change?.className : undefined,
  };
}

/** Share the same subtree boundaries between the background boxes and the row text. */
function useHighlightRows(
  subtrees: ReadonlyMap<FragmentId, TreeRowRange>,
  fragmentIds?: ReadonlySet<FragmentId>,
): readonly TreeRowRange[] {
  return useMemo(
    () => (fragmentIds ? collectTreeHighlightRowRanges(subtrees, fragmentIds) : []),
    [subtrees, fragmentIds],
  );
}

function includesRow(ranges: readonly TreeRowRange[], index: number): boolean {
  return ranges.some((range) => range.startRowIndex <= index && index < range.endRowIndex);
}
