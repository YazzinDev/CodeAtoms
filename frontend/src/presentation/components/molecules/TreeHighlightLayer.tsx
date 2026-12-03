import { useMemo } from "react";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import { TREE_ROW_HEIGHT_PX } from "../../../application/services/RepresentationScrollService";
import type { ProjectedTreeNode } from "../../../application/services/TreeRowProjectionService";
import {
  collectTreeHighlightRowRanges,
  type TreeRowRange,
} from "../../model/TreeHighlightRowRanges";
import type { MeasureTreeRow, TreeRowHorizontalBounds } from "../../hooks/useTreeHighlightLayout";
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
  readonly projectedTreeRows: readonly ProjectedTreeNode[];
  readonly measureTreeRow: MeasureTreeRow | null;
}

const HORIZONTAL_PADDING_PX = 3;

/** Draws connected AST ranges behind the rows without changing their hit targets. */
export function TreeHighlightLayer(props: TreeHighlightLayerProps) {
  const highlightRegions = useMemo(() => {
    const highlightRowRanges = collectTreeHighlightRowRanges(
      props.subtreeRowRangesByFragmentId,
      props.highlightedFragmentIds,
    );
    return highlightRowRanges.map((rowRange) => ({
      ...rowRange,
      horizontalBounds: props.measureTreeRow
        ? measureTreeRegion(rowRange, props.projectedTreeRows, props.measureTreeRow)
        : null,
    }));
  }, [
    props.subtreeRowRangesByFragmentId,
    props.highlightedFragmentIds,
    props.projectedTreeRows,
    props.measureTreeRow,
  ]);
  const visibleHighlightRegions = highlightRegions.filter(
    (region) =>
      region.endRowIndex > props.renderedTreeRowRange.startRowIndex &&
      region.startRowIndex < props.renderedTreeRowRange.endRowIndex,
  );

  return (
    <div
      className={`tree-highlight-layer tree-highlight-layer--${props.highlightKind}`}
      aria-hidden="true"
    >
      {visibleHighlightRegions.map((region) => (
        <div
          key={region.startRowIndex}
          className={`tree-highlight-layer__region ${props.optimizationChangeClassName ?? ""}`.trim()}
          // Full region bounds stay stable when some of the rows scroll out of view.
          style={{
            top: region.startRowIndex * TREE_ROW_HEIGHT_PX,
            height: (region.endRowIndex - region.startRowIndex) * TREE_ROW_HEIGHT_PX,
            left: region.horizontalBounds?.left,
            width: region.horizontalBounds
              ? region.horizontalBounds.right - region.horizontalBounds.left
              : 0,
            visibility: region.horizontalBounds ? undefined : "hidden",
          }}
        />
      ))}
    </div>
  );
}

function measureTreeRegion(
  rowRange: TreeRowRange,
  projectedTreeRows: readonly ProjectedTreeNode[],
  measureTreeRow: MeasureTreeRow,
): TreeRowHorizontalBounds {
  let left = Infinity;
  let right = 0;
  for (let rowIndex = rowRange.startRowIndex; rowIndex < rowRange.endRowIndex; rowIndex++) {
    const rowBounds = measureTreeRow(projectedTreeRows[rowIndex]);
    left = Math.min(left, rowBounds.left);
    right = Math.max(right, rowBounds.right);
  }
  return { left: left - HORIZONTAL_PADDING_PX, right: right + HORIZONTAL_PADDING_PX };
}
