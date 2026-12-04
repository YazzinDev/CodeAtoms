import { memo, useCallback, useMemo, type CSSProperties } from "react";
import type { DecorationSet } from "@codemirror/view";
import type { FragmentId } from "../../../../domain/model/fragment/FragmentId";
import type { Fragment } from "../../../../domain/model/fragment/Fragment";
import type { GraphIndices } from "../../../../domain/services/GraphIndices";
import type { Representation } from "../../../../domain/model/representation/Representation";
import type { RepresentationId } from "../../../../domain/model/representation/RepresentationId";
import type { RepresentationContent } from "../../../../domain/model/representation/content/RepresentationContent";
import type { RelatedFragments } from "../../../hooks/useRelatedFragmentIds";
import type { OptimizationChangeHighlight } from "../../../model/OptimizationChangeHighlight";
import { TextRepresentationViewer } from "../TextRepresentationViewer";
import { TreeRepresentationViewer } from "../TreeRepresentationViewer";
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
  readonly headingId: string;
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

  return (
    <section
      className="representation-panel"
      hidden={props.hidden}
      style={panelWidthStyle}
      aria-labelledby={props.hidden ? undefined : props.headingId}
    >
      {/* Text viewers use source offsets, while tree viewers use node IDs for fragment highlights. */}
      <div className="representation-panel__content">
        {"text" in content ? (
          // A new document needs a fresh editor so its ranges never refer to the previous text.
          <TextRepresentationViewer
            key={content.text}
            title={displayName}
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
