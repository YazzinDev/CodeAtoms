import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
} from "react";
import type { DecorationSet } from "@codemirror/view";
import type { FragmentId } from "../../../../domain/model/fragment/FragmentId";
import type { Fragment } from "../../../../domain/model/fragment/Fragment";
import type { GraphIndices } from "../../../../domain/services/GraphIndices";
import type { Representation } from "../../../../domain/model/representation/Representation";
import type { RepresentationId } from "../../../../domain/model/representation/RepresentationId";
import type { RepresentationContent } from "../../../../domain/model/representation/content/RepresentationContent";
import type { RelatedFragments } from "../../../hooks/useRelatedFragmentIds";
import type { OptimizationChangeHighlight } from "../../../model/OptimizationChangeHighlight";
import { explorerFocusTarget } from "../../../interaction/explorerFocus";
import { TextRepresentationViewer } from "../TextRepresentationViewer";
import { TreeRepresentationViewer } from "../TreeRepresentationViewer";
import { RepresentationPanelHeader } from "../../molecules/RepresentationPanelHeader";
import "./RepresentationPanel.css";
import { representationContentWidth } from "./representationContentWidth";

interface RepresentationPanelProps {
  readonly fragmentDepths?: ReadonlyMap<FragmentId, number>;
  readonly sourceFileFragments?: ReadonlySet<FragmentId>;
  readonly sourceFileDecorations?: DecorationSet;
  readonly hidden?: boolean;
  readonly representation: Representation;
  readonly fragmentById: ReadonlyMap<FragmentId, Fragment>;
  readonly labelByFragmentId: ReadonlyMap<FragmentId, string>;
  readonly childrenByFragmentId: GraphIndices["childrenByFragmentId"];
  readonly parentByFragmentId: GraphIndices["parentByFragmentId"];
  readonly selectedRelatedFragments: RelatedFragments;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly keyboardPreviewFragmentId: FragmentId | null;
  readonly hoveredFragmentId?: FragmentId | null;
  readonly originRepresentationId?: RepresentationId | null;
  readonly onHideRepresentation?: (id: string) => void;
  readonly title?: string;
  readonly optimizationChangeHighlight?: OptimizationChangeHighlight;
  readonly onFragmentClick: (
    targetFragmentId: FragmentId,
    sourceRepresentationId?: RepresentationId,
  ) => void;
  readonly onFragmentHover: (targetFragmentId: FragmentId | null) => void;
  readonly onFragmentKeyboardPreview: (targetFragmentId: FragmentId | null) => void;
}

/**
 * Displays one text or tree representation with its content sizing and fragment highlights.
 * Routes fragment clicks with the representation identity to coordinate selection across panels.
 */
export const RepresentationPanel = memo(function RepresentationPanel(
  props: RepresentationPanelProps,
) {
  const representation: Representation = props.representation;
  const content: RepresentationContent = representation.content;
  const displayName = props.title ?? representation.displayName;

  const headingId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const wasHidden = useRef(props.hidden);
  useLayoutEffect(() => {
    // Reopening the last hidden view removes the menu button that held focus.
    if (wasHidden.current && !props.hidden && document.activeElement === document.body) {
      panelRef.current?.querySelector<HTMLElement>('[role="application"][tabindex]')?.focus();
    }
    wasHidden.current = props.hidden;
  }, [props.hidden]);

  useEffect(() => {
    // CodeMirror and the tree position the marker after updating their own viewports.
    if (props.keyboardPreviewFragmentId === null) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      const row = panel?.parentElement;
      const marker = panel?.querySelector(".fragment-navigation-target");
      if (!row || !marker) {
        return;
      }
      const bounds = marker.getBoundingClientRect();
      const viewport = row.getBoundingClientRect();
      // Round outward so a fractional pixel cannot leave the edge clipped.
      if (bounds.left < viewport.left) {
        row.scrollLeft += Math.floor(bounds.left - viewport.left);
      } else if (bounds.right > viewport.right && bounds.width <= viewport.width) {
        row.scrollLeft += Math.ceil(bounds.right - viewport.right);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [props.keyboardPreviewFragmentId]);

  const canHide = Boolean(props.onHideRepresentation);
  const canDelete = canHide && props.keyboardPreviewFragmentId === null;
  const navigationHint =
    props.keyboardPreviewFragmentId !== null
      ? "Escape returns to the representation and keeps the selection."
      : "Arrow keys enter fragments. Escape clears the selection." +
        (canHide ? " Delete hides this representation." : "");

  // Code and tree labels determine the width, including rows outside the visible area.
  const contentWidth = useMemo(() => representationContentWidth(content), [content]);
  const panelWidthStyle = {
    // RepresentationPanel.css uses this preferred width to distribute space between panels.
    "--panel-content-width": contentWidth,
  } as CSSProperties;

  // The panel where selection started keeps its scroll position while related panels follow it.
  const isSelectionOrigin: boolean = props.originRepresentationId === representation.id;
  const onFragmentClick = props.onFragmentClick;

  // Include the owning representation so the workspace can identify the selection origin.
  const handleFragmentClick = useCallback(
    (targetFragmentId: FragmentId): void => {
      onFragmentClick(targetFragmentId, representation.id);
    },
    [onFragmentClick, representation.id],
  );

  function hidePanel(): void {
    const panel = panelRef.current;
    if (!panel || !props.onHideRepresentation) {
      return;
    }

    // Prepared panels can stay mounted while hidden. Only visible neighbors can take focus.
    const panels = Array.from(
      panel.parentElement?.querySelectorAll<HTMLElement>(":scope > section:not([hidden])") ?? [],
    );
    const index = panels.indexOf(panel);
    const neighbor = panels[index + 1] ?? panels[index - 1];
    const viewer = neighbor?.querySelector<HTMLElement>('[role="application"][tabindex]');
    (viewer ?? explorerFocusTarget(panel))?.focus();
    props.onHideRepresentation(representation.id);
  }

  return (
    <section
      ref={panelRef}
      className="representation-panel"
      hidden={props.hidden}
      style={panelWidthStyle}
      aria-labelledby={headingId}
      onKeyDown={(event) => {
        if (
          !canDelete ||
          event.key !== "Delete" ||
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.nativeEvent.isComposing
        ) {
          return;
        }
        event.preventDefault();
        // Holding Delete must not hide the next panel when focus moves.
        if (!event.repeat) {
          hidePanel();
        }
      }}
    >
      <RepresentationPanelHeader
        headingId={headingId}
        displayName={displayName}
        onHideRepresentation={
          canHide
            ? (event) => {
                event.stopPropagation();
                hidePanel();
              }
            : undefined
        }
      />
      {/* Text viewers use source offsets, while tree viewers use node IDs for fragment highlights. */}
      <div className="representation-panel__content">
        {"text" in content ? (
          // A new document needs a fresh editor so its ranges never refer to the previous text.
          <TextRepresentationViewer
            key={content.text}
            title={displayName}
            navigationHint={navigationHint}
            canDelete={canDelete}
            content={content}
            labelByFragmentId={props.labelByFragmentId}
            childrenByFragmentId={props.childrenByFragmentId}
            parentByFragmentId={props.parentByFragmentId}
            fragmentDepths={props.fragmentDepths}
            sourceFileDecorations={props.sourceFileDecorations}
            optimizationChangeHighlight={props.optimizationChangeHighlight}
            selectedRelatedFragments={props.selectedRelatedFragments}
            previewDirectFragmentIds={props.previewDirectFragmentIds}
            previewContextualFragmentIds={props.previewContextualFragmentIds}
            keyboardPreviewFragmentId={props.keyboardPreviewFragmentId}
            hoveredFragmentId={props.hoveredFragmentId ?? null}
            isSelectionOrigin={isSelectionOrigin}
            onFragmentClick={handleFragmentClick}
            onFragmentHover={props.onFragmentHover}
            onFragmentKeyboardPreview={props.onFragmentKeyboardPreview}
          />
        ) : (
          <TreeRepresentationViewer
            parentByFragmentId={props.parentByFragmentId}
            title={displayName}
            navigationHint={navigationHint}
            canDelete={canDelete}
            sourceFileFragments={props.sourceFileFragments}
            content={content}
            optimizationChangeHighlight={props.optimizationChangeHighlight}
            selectedRelatedFragments={props.selectedRelatedFragments}
            previewDirectFragmentIds={props.previewDirectFragmentIds}
            previewContextualFragmentIds={props.previewContextualFragmentIds}
            keyboardPreviewFragmentId={props.keyboardPreviewFragmentId}
            fragmentById={props.fragmentById}
            isSelectionOrigin={isSelectionOrigin}
            onFragmentClick={handleFragmentClick}
            onFragmentHover={props.onFragmentHover}
            onFragmentKeyboardPreview={props.onFragmentKeyboardPreview}
          />
        )}
      </div>
    </section>
  );
});
