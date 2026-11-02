import { useMemo } from "react";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import { TREE_ROW_HEIGHT_PX } from "../../../application/services/RepresentationScrollService";
import {
  collectTreeHighlightRowRanges,
  type TreeRowRange,
} from "../../model/TreeHighlightRowRanges";
import "./TreeHighlightLayer.css";

interface TreeHighlightLayerProps {
  readonly subtreeRowRangesByFragmentId: ReadonlyMap<FragmentId, TreeRowRange>;
  readonly highlightedFragmentIds: ReadonlySet<FragmentId>;
  readonly highlightKind:
    | "direct"
    | "contextual"
    | "preview-direct"
    | "preview-contextual"
    | "optimization-change";
  readonly optimizationChangeClassName?: string;
  readonly renderedTreeRowRange: TreeRowRange;
}

/** Draws connected AST ranges behind the rows without changing their hit targets. */
export function TreeHighlightLayer(props: TreeHighlightLayerProps) {
  const highlightRowRanges = useMemo(
    () =>
      collectTreeHighlightRowRanges(
        props.subtreeRowRangesByFragmentId,
        props.highlightedFragmentIds,
      ),
    [props.subtreeRowRangesByFragmentId, props.highlightedFragmentIds],
  );
  const visibleHighlightRowRanges = highlightRowRanges.filter(
    (highlightRowRange) =>
      highlightRowRange.endRowIndex > props.renderedTreeRowRange.startRowIndex &&
      highlightRowRange.startRowIndex < props.renderedTreeRowRange.endRowIndex,
  );

  return (
    <div
      className={`tree-highlight-layer tree-highlight-layer--${props.highlightKind}`}
      aria-hidden="true"
    >
      {visibleHighlightRowRanges.map((highlightRowRange) => (
        <div
          key={highlightRowRange.startRowIndex}
          className={`tree-highlight-layer__region ${props.optimizationChangeClassName ?? ""}`.trim()}
          // Full subtree coordinates keep borders stable when their ends scroll out of view.
          style={{
            top: highlightRowRange.startRowIndex * TREE_ROW_HEIGHT_PX,
            height:
              (highlightRowRange.endRowIndex - highlightRowRange.startRowIndex) *
              TREE_ROW_HEIGHT_PX,
          }}
        />
      ))}
    </div>
  );
}
