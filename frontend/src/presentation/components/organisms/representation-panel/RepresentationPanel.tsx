import { useCallback, useMemo, type CSSProperties, type ReactNode } from "react";
import type { FragmentId } from "../../../../domain/model/fragment/FragmentId";
import type { FragmentType } from "../../../../domain/model/fragment/FragmentType";
import type { Representation } from "../../../../domain/model/representation/Representation";
import type { RepresentationId } from "../../../../domain/model/representation/RepresentationId";
import type { RepresentationContent } from "../../../../domain/model/representation/content/RepresentationContent";
import type { OptimizationChangeHighlight } from "../../../model/OptimizationChangeHighlight";
import { TextRepresentationViewer } from "../TextRepresentationViewer";
import { TreeRepresentationViewer } from "../TreeRepresentationViewer";
import { RepresentationPanelHeader } from "../../molecules/RepresentationPanelHeader";
import "./RepresentationPanel.css";
import { representationUnwrappedWidth } from "./representationUnwrappedWidth";

interface RepresentationPanelProps {
  readonly fragmentDepths?: ReadonlyMap<FragmentId, number>;
  readonly sourceFileFragments?: ReadonlySet<FragmentId>;
  readonly representation: Representation;
  readonly selectedDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly selectedContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly hoveredFragmentId?: FragmentId | null;
  readonly originRepresentationId?: RepresentationId | null;
  readonly onHideRepresentation?: () => void;
  readonly headerAction?: ReactNode;
  readonly title?: string;
  readonly optimizationChangeHighlight?: OptimizationChangeHighlight;
  readonly onFragmentClick: (
    targetFragmentId: FragmentId,
    sourceRepresentationId?: RepresentationId,
  ) => void;
  readonly onFragmentHover: (targetFragmentId: FragmentId | null) => void;
}

/**
 * Displays one representation with its header, content sizing and fragment highlights.
 * Routes fragment clicks with the representation identity to coordinate selection across panels.
 */
export function RepresentationPanel(props: RepresentationPanelProps) {
  const representation: Representation = props.representation;
  const content: RepresentationContent = representation.content;

  // Code and tree labels determine the width, including rows outside the visible area.
  const unwrappedWidth = useMemo(() => representationUnwrappedWidth(content), [content]);
  const panelWidthStyle = {
    // RepresentationPanel.css uses this preferred width to distribute space between panels.
    "--panel-unwrapped-width": unwrappedWidth,
  } as CSSProperties;

  // Tree nodes reference fragment IDs, while their icon categories come from fragment types.
  const fragmentTypeById: ReadonlyMap<FragmentId, FragmentType> = useMemo(() => {
    const typeMapping = new Map<FragmentId, FragmentType>();
    for (const fragment of representation.fragments) {
      typeMapping.set(fragment.id, fragment.type);
    }
    return typeMapping;
  }, [representation.fragments]);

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
    <section className="representation-panel" style={panelWidthStyle}>
      <RepresentationPanelHeader
        stage={representation.stage}
        onHideRepresentation={props.onHideRepresentation}
        headerAction={props.headerAction}
        title={props.title}
      />

      {/* Text viewers use source offsets, while tree viewers use node IDs for fragment highlights. */}
      <div className="representation-panel__content">
        {"text" in content ? (
          // A new document needs a fresh editor so its ranges never refer to the previous text.
          <TextRepresentationViewer
            key={content.text}
            stage={representation.stage}
            content={content}
            fragmentDepths={props.fragmentDepths}
            sourceFileFragments={props.sourceFileFragments}
            optimizationChangeHighlight={props.optimizationChangeHighlight}
            selectedDirectFragmentIds={props.selectedDirectFragmentIds}
            selectedContextualFragmentIds={props.selectedContextualFragmentIds}
            previewDirectFragmentIds={props.previewDirectFragmentIds}
            previewContextualFragmentIds={props.previewContextualFragmentIds}
            hoveredFragmentId={props.hoveredFragmentId ?? null}
            isSelectionOrigin={isSelectionOrigin}
            onFragmentClick={handleFragmentClick}
            onFragmentHover={props.onFragmentHover}
          />
        ) : (
          <TreeRepresentationViewer
            content={content}
            optimizationChangeHighlight={props.optimizationChangeHighlight}
            selectedDirectFragmentIds={props.selectedDirectFragmentIds}
            selectedContextualFragmentIds={props.selectedContextualFragmentIds}
            previewDirectFragmentIds={props.previewDirectFragmentIds}
            previewContextualFragmentIds={props.previewContextualFragmentIds}
            fragmentTypeById={fragmentTypeById}
            isSelectionOrigin={isSelectionOrigin}
            onFragmentClick={handleFragmentClick}
            onFragmentHover={props.onFragmentHover}
          />
        )}
      </div>
    </section>
  );
}
