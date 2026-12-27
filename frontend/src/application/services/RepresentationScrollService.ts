import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { FragmentTextMapping } from "../../domain/model/representation/content/FragmentTextMapping";
import type { ProjectedTreeNode } from "./TreeRowProjectionService";

export interface TextScrollTarget {
  readonly targetScrollTop: number;
}

export interface LineLayoutBounds {
  readonly top: number;
  readonly bottom: number;
  readonly height: number;
}

export interface TextViewportMetrics {
  readonly clientHeight: number;
  readonly scrollHeight: number;
  readonly defaultLineHeight: number;
  readonly docLength: number;
  readonly resolveLineLayoutAtOffset: (characterOffset: number) => LineLayoutBounds;
}

export interface TreeScrollTarget {
  readonly targetScrollTop: number;
  readonly targetScrollLeft: number;
}

export interface TreeContainerMetrics {
  readonly rowHeight: number;
  readonly clientHeight: number;
  readonly scrollHeight: number;
  readonly clientWidth: number;
  readonly scrollWidth: number;
}

interface TargetCharacterOffsets {
  readonly firstFragmentOffset: number;
  readonly boundingStartOffset: number;
  readonly boundingEndOffset: number;
}

export const TREE_ROW_HEIGHT_PX: number = 24;
export const TREE_INDENTATION_GUIDE_WIDTH_PX: number = 16;
export const TREE_INDENTATION_SPACER_WIDTH_PX: number = 8;

/**
 * Resolves active text fragment mappings by prioritizing direct transformations
 * over contextual relationships.
 */
function resolveTextScrollFragmentIds(
  fragmentTextMappings: readonly FragmentTextMapping[],
  selectedDirectFragmentIds: ReadonlySet<FragmentId>,
  selectedContextualFragmentIds: ReadonlySet<FragmentId>,
): ReadonlySet<FragmentId> {
  const directMatchingFragmentIds = new Set<FragmentId>();
  for (const candidateMapping of fragmentTextMappings) {
    if (selectedDirectFragmentIds.has(candidateMapping.fragmentId)) {
      directMatchingFragmentIds.add(candidateMapping.fragmentId);
    }
  }

  // Direct transformation mappings take absolute precedence, so return immediately to avoid diluting focus with outer scopes.
  if (directMatchingFragmentIds.size > 0) {
    return directMatchingFragmentIds;
  }

  const contextualMatchingFragmentIds = new Set<FragmentId>();
  for (const candidateMapping of fragmentTextMappings) {
    if (selectedContextualFragmentIds.has(candidateMapping.fragmentId)) {
      contextualMatchingFragmentIds.add(candidateMapping.fragmentId);
    }
  }

  return contextualMatchingFragmentIds;
}

/**
 * Extracts character span bounds for matching fragments, keeping the first encountered
 * offset as the anchor for top alignment when spans exceed the viewport.
 */
function resolveFragmentCharacterBounds(
  fragmentTextMappings: readonly FragmentTextMapping[],
  targetFragmentIds: ReadonlySet<FragmentId>,
): TargetCharacterOffsets | null {
  let firstFragmentOffset: number | undefined;
  let boundingStartOffset: number = Infinity;
  let boundingEndOffset: number = -Infinity;

  for (const fragmentMapping of fragmentTextMappings) {
    // Ignore mappings that do not match any currently active fragment selection.
    if (!targetFragmentIds.has(fragmentMapping.fragmentId)) {
      continue;
    }

    for (const textCharacterRange of fragmentMapping.ranges) {
      // Capture the very first character offset encountered to act as anchor line for large spans.
      if (firstFragmentOffset === undefined) {
        firstFragmentOffset = textCharacterRange.startOffset;
      }

      if (textCharacterRange.startOffset < boundingStartOffset) {
        boundingStartOffset = textCharacterRange.startOffset;
      }

      if (textCharacterRange.endOffset > boundingEndOffset) {
        boundingEndOffset = textCharacterRange.endOffset;
      }
    }
  }

  // Abort if no character offsets were registered across matching fragments.
  if (firstFragmentOffset === undefined || boundingStartOffset > boundingEndOffset) {
    return null;
  }

  return {
    firstFragmentOffset,
    boundingStartOffset,
    boundingEndOffset,
  };
}

/**
 * Computes the target vertical scroll position for text-based representations.
 * Centers the span when it fits inside the viewport, otherwise aligns the first
 * fragment at the top with two lines of padding.
 */
export function calculateTextScrollTarget(
  fragmentTextMappings: readonly FragmentTextMapping[],
  selectedDirectFragmentIds: ReadonlySet<FragmentId>,
  selectedContextualFragmentIds: ReadonlySet<FragmentId>,
  viewportMetrics: TextViewportMetrics,
): TextScrollTarget | null {
  // Guard against unmeasured containers (e.g. SSR rendering or hidden tab before initial DOM layout).
  if (viewportMetrics.clientHeight <= 0) {
    return null;
  }

  const activeTargetFragmentIds: ReadonlySet<FragmentId> = resolveTextScrollFragmentIds(
    fragmentTextMappings,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
  );

  // Preserve current scroll position if this representation contains neither direct nor contextual targets.
  if (activeTargetFragmentIds.size === 0) {
    return null;
  }

  const characterOffsets: TargetCharacterOffsets | null = resolveFragmentCharacterBounds(
    fragmentTextMappings,
    activeTargetFragmentIds,
  );

  // Guard against mappings without character coordinate ranges.
  if (characterOffsets === null) {
    return null;
  }

  // Constrain offsets within document length to avoid looking up out-of-bound line layout blocks.
  const documentLength: number = viewportMetrics.docLength;
  const clampedFirstOffset: number = Math.max(
    0,
    Math.min(characterOffsets.firstFragmentOffset, documentLength),
  );
  const clampedStartOffset: number = Math.max(
    0,
    Math.min(characterOffsets.boundingStartOffset, documentLength),
  );
  const clampedEndOffset: number = Math.max(
    0,
    Math.min(characterOffsets.boundingEndOffset, documentLength),
  );

  // Resolve pixel coordinates for start, end, and first anchor lines from the editor layout engine.
  const firstLineLayout: LineLayoutBounds =
    viewportMetrics.resolveLineLayoutAtOffset(clampedFirstOffset);
  const startLineLayout: LineLayoutBounds =
    viewportMetrics.resolveLineLayoutAtOffset(clampedStartOffset);
  const endLineLayout: LineLayoutBounds =
    viewportMetrics.resolveLineLayoutAtOffset(clampedEndOffset);

  const spanTopPx: number = startLineLayout.top;
  const spanBottomPx: number = endLineLayout.bottom;
  // Span height is the full vertical distance from the top of the start line to the bottom of the end line.
  const spanHeightPx: number = spanBottomPx - spanTopPx;

  const estimatedLineHeightPx: number =
    viewportMetrics.defaultLineHeight > 0
      ? viewportMetrics.defaultLineHeight
      : firstLineLayout.height;
  // Two lines of vertical buffer prevent code from sticking flush against the top viewport edge.
  const paddingAbovePx: number = 2 * estimatedLineHeightPx;

  let desiredScrollTopPx: number;

  // When the entire span fits in the viewport, center the span's midpoint on the viewport's midpoint.
  if (spanHeightPx <= viewportMetrics.clientHeight) {
    // Calculate the geometric center of the target code span.
    const spanCenterPx: number = spanTopPx + spanHeightPx / 2;
    // Offset the container so that spanCenterPx aligns exactly with the viewport's vertical center.
    desiredScrollTopPx = spanCenterPx - viewportMetrics.clientHeight / 2;
  } else {
    // When the span exceeds viewport height, align the first line with padding to avoid cropping the beginning.
    desiredScrollTopPx = firstLineLayout.top - paddingAbovePx;
  }

  // Compute maximum allowed scroll offset to prevent scrolling past the document bottom.
  const maximumScrollTopPx: number = Math.max(
    0,
    viewportMetrics.scrollHeight - viewportMetrics.clientHeight,
  );
  // Clamp target offset within valid scroll boundary [0, maximumScrollTopPx].
  const clampedScrollTopPx: number = Math.max(0, Math.min(desiredScrollTopPx, maximumScrollTopPx));

  return { targetScrollTop: clampedScrollTopPx };
}

/**
 * Resolves active tree fragment identifiers, preferring direct transformations
 * over contextual relationships.
 */
function resolveTreeScrollFragmentIds(
  projectedTreeRows: readonly ProjectedTreeNode[],
  selectedDirectFragmentIds: ReadonlySet<FragmentId>,
  selectedContextualFragmentIds: ReadonlySet<FragmentId>,
): ReadonlySet<FragmentId> {
  const directMatchingFragmentIds = new Set<FragmentId>();
  for (const treeRow of projectedTreeRows) {
    if (selectedDirectFragmentIds.has(treeRow.node.fragmentId)) {
      directMatchingFragmentIds.add(treeRow.node.fragmentId);
    }
  }

  // Prioritize direct transformations over broad contextual ancestors.
  if (directMatchingFragmentIds.size > 0) {
    return directMatchingFragmentIds;
  }

  const contextualMatchingFragmentIds = new Set<FragmentId>();
  for (const treeRow of projectedTreeRows) {
    if (selectedContextualFragmentIds.has(treeRow.node.fragmentId)) {
      contextualMatchingFragmentIds.add(treeRow.node.fragmentId);
    }
  }

  return contextualMatchingFragmentIds;
}

/**
 * Computes target vertical and horizontal scroll positions for virtualized AST syntax trees.
 * Centers rows when they fit within the viewport, otherwise aligns the first node with two rows of padding.
 * Deeply nested nodes scroll horizontally with one level of parent indentation padding.
 */
export function calculateTreeScrollTarget(
  projectedTreeRows: readonly ProjectedTreeNode[],
  selectedDirectFragmentIds: ReadonlySet<FragmentId>,
  selectedContextualFragmentIds: ReadonlySet<FragmentId>,
  containerMetrics: TreeContainerMetrics,
): TreeScrollTarget | null {
  // Guard against unmeasured containers during early render passes.
  if (containerMetrics.clientHeight <= 0) {
    return null;
  }

  const activeTargetFragmentIds: ReadonlySet<FragmentId> = resolveTreeScrollFragmentIds(
    projectedTreeRows,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
  );

  // Preserve scroll position if none of the active fragments exist in this tree.
  if (activeTargetFragmentIds.size === 0) {
    return null;
  }

  // Collect linearized row indices matching the active selection.
  const matchingRowIndices: number[] = [];
  for (let rowIndex = 0; rowIndex < projectedTreeRows.length; rowIndex += 1) {
    const candidateFragmentId: FragmentId = projectedTreeRows[rowIndex].node.fragmentId;
    if (activeTargetFragmentIds.has(candidateFragmentId)) {
      matchingRowIndices.push(rowIndex);
    }
  }

  // Guard against selections that matched fragment IDs but yielded no visible projected rows.
  if (matchingRowIndices.length === 0) {
    return null;
  }

  const firstMatchingRowIndex: number = matchingRowIndices[0];
  const minimumRowIndex: number = matchingRowIndices[0];
  const maximumRowIndex: number = matchingRowIndices[matchingRowIndices.length - 1];

  // The viewer uses the same height for visible and offscreen rows.
  const rowHeight = containerMetrics.rowHeight;
  const spanTopPx: number = minimumRowIndex * rowHeight;
  // Span bottom extends to the bottom edge of the last matching row (+ 1 row height).
  const spanBottomPx: number = (maximumRowIndex + 1) * rowHeight;
  const spanHeightPx: number = spanBottomPx - spanTopPx;
  // Two row heights provide visual buffer above the top row.
  const paddingAbovePx: number = 2 * rowHeight;

  let desiredScrollTopPx: number;

  // Center matching rows when the entire vertical group fits within the container height.
  if (spanHeightPx <= containerMetrics.clientHeight) {
    // Find geometric vertical midpoint across the matching row slice.
    const spanCenterPx: number = spanTopPx + spanHeightPx / 2;
    // Align the span midpoint with the vertical center of the container viewport.
    desiredScrollTopPx = spanCenterPx - containerMetrics.clientHeight / 2;
  } else {
    // When the row group exceeds container height, align the first matching row with 2 rows buffer at top.
    const firstRowTopPx: number = firstMatchingRowIndex * rowHeight;
    desiredScrollTopPx = firstRowTopPx - paddingAbovePx;
  }

  // Prevent scrolling beyond the total scrollable content height.
  const maximumScrollTopPx: number = Math.max(
    0,
    containerMetrics.scrollHeight - containerMetrics.clientHeight,
  );
  const clampedScrollTopPx: number = Math.max(0, Math.min(desiredScrollTopPx, maximumScrollTopPx));

  // Determine horizontal alignment based on node nesting depth.
  const targetNodeDepth: number = projectedTreeRows[firstMatchingRowIndex].depth;
  const maximumScrollLeftPx: number = Math.max(
    0,
    containerMetrics.scrollWidth - containerMetrics.clientWidth,
  );

  let desiredScrollLeftPx: number = 0;
  // For nodes nested deeper than level 1, scroll horizontally while exposing one ancestor guide column as context.
  if (targetNodeDepth > 1) {
    // 8px spacer + (depth - 1) * 16px guide width preserves the immediate parent indentation guide line to the left.
    desiredScrollLeftPx =
      TREE_INDENTATION_SPACER_WIDTH_PX + (targetNodeDepth - 1) * TREE_INDENTATION_GUIDE_WIDTH_PX;
  }

  // Constrain horizontal scroll within valid range [0, maximumScrollLeftPx].
  const clampedScrollLeftPx: number = Math.max(
    0,
    Math.min(desiredScrollLeftPx, maximumScrollLeftPx),
  );

  return {
    targetScrollTop: clampedScrollTopPx,
    targetScrollLeft: clampedScrollLeftPx,
  };
}
