import type { CSSProperties } from "react";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { Fragment } from "../../../domain/model/fragment/Fragment";
import type { TreeContent } from "../../../domain/model/representation/content/TreeContent";
import { useTreeHighlights } from "../../hooks/tree/useTreeHighlights";
import { useTreeNavigation, type TreeNavigationInputs } from "../../hooks/tree/useTreeNavigation";
import { useTreeViewport } from "../../hooks/tree/useTreeViewport";
import { TreeHighlightLayer } from "../molecules/TreeHighlightLayer";
import { TreeRowItem } from "../molecules/TreeRowItem";
import "./TreeRepresentationViewer.css";

interface TreeRepresentationViewerProps extends TreeNavigationInputs {
  readonly sourceFileFragments?: ReadonlySet<FragmentId>;
  readonly navigationHint?: string;
  readonly canDelete?: boolean;
  readonly content: TreeContent;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly fragmentById?: ReadonlyMap<FragmentId, Fragment>;
  readonly isSelectionOrigin?: boolean;
  readonly onFragmentHover?: (targetFragmentId: FragmentId | null) => void;
}

/** Renders the visible tree rows and their overlays in one keyboard-accessible viewport. */
export function TreeRepresentationViewer(props: TreeRepresentationViewerProps) {
  const viewport = useTreeViewport(
    props.content.root,
    props.selectedRelatedFragments,
    props.isSelectionOrigin ?? false,
  );
  const {
    scrollContainerRef,
    rowHeight,
    totalHeight,
    projectedTreeRows,
    virtualTreeRows,
    measureTreeRow,
  } = viewport;
  const navigation = useTreeNavigation(props, viewport);
  const { navigationAnnouncement } = navigation;
  const highlights = useTreeHighlights(viewport.subtreeRanges, {
    selected: props.selectedRelatedFragments,
    preview: {
      directFragmentIds: props.previewDirectFragmentIds,
      contextualFragmentIds: props.previewContextualFragmentIds,
    },
    navigationFragmentId: measureTreeRow ? props.keyboardPreviewFragmentId : null,
    change: props.optimizationChangeHighlight,
  });
  const renderedTreeRowRange = {
    startRowIndex: virtualTreeRows.at(0)?.index ?? 0,
    endRowIndex: (virtualTreeRows.at(-1)?.index ?? -1) + 1,
  };

  return (
    <div className="representation-tree-wrapper">
      <div
        ref={scrollContainerRef}
        className="representation-tree representation-tree-viewport"
        style={{ "--tree-row-height": `${rowHeight}px` } as CSSProperties}
        role="application"
        tabIndex={0}
        aria-label={props.title ?? "Abstract Syntax Tree"}
        aria-description={props.navigationHint}
        aria-keyshortcuts={props.canDelete ? "Delete" : undefined}
        {...navigation.viewportEvents}
      >
        {/* The live region owns node announcements for this visual tree. */}
        <div
          className="representation-tree__virtual-container"
          aria-hidden="true"
          style={{
            height: `${totalHeight}px`,
            // Skipped rows reserve their height while rendered rows determine the shared content width.
            paddingTop: virtualTreeRows.at(0)?.start ?? 0,
          }}
        >
          {highlights.layers.map((layer) => (
            <TreeHighlightLayer
              key={layer.highlightKind}
              {...layer}
              rowHeight={rowHeight}
              projectedTreeRows={projectedTreeRows}
              measureTreeRow={measureTreeRow}
              renderedTreeRowRange={renderedTreeRowRange}
            />
          ))}
          {virtualTreeRows.map(({ index }) => {
            const projectedTreeRow = projectedTreeRows[index];
            const fragmentId = projectedTreeRow.node.fragmentId;
            return (
              <TreeRowItem
                key={fragmentId}
                isDirect={highlights.isDirect(index)}
                changeClassName={highlights.changeClassName(index)}
                isOtherSourceFile={
                  props.sourceFileFragments !== undefined &&
                  !props.sourceFileFragments.has(fragmentId)
                }
                projectedTreeRow={projectedTreeRow}
                rowId={`${navigation.treeId}-row-${index}`}
                isFocused={fragmentId === navigation.focusedFragmentId}
                fragmentType={props.fragmentById?.get(fragmentId)?.type}
                onFragmentClick={props.onFragmentClick}
                onFragmentHover={props.onFragmentHover}
                onFocusFragment={navigation.focusClickedFragment}
              />
            );
          })}
        </div>
        <div className="ui-accessible-text" aria-live="polite" aria-atomic="true">
          {navigationAnnouncement && (
            <span key={navigationAnnouncement.fragmentId}>{navigationAnnouncement.text}</span>
          )}
        </div>
      </div>
    </div>
  );
}
