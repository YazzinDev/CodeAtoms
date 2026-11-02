import { useCallback, useMemo, type ReactNode } from "react";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { FragmentType } from "../../../domain/model/fragment/FragmentType";
import type { Representation } from "../../../domain/model/representation/Representation";
import type { RepresentationId } from "../../../domain/model/representation/RepresentationId";
import type { RepresentationContent } from "../../../domain/model/representation/content/RepresentationContent";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";
import { TextRepresentationViewer } from "./TextRepresentationViewer";
import { TreeRepresentationViewer } from "./TreeRepresentationViewer";
import { RepresentationPanelHeader } from "../molecules/RepresentationPanelHeader";
import "./RepresentationPanel.css";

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
 * Displays a representation using the appropriate content viewer.
 */
export function RepresentationPanel(props: RepresentationPanelProps) {
  const representation: Representation = props.representation;
  const content: RepresentationContent = representation.content;

  const fragmentTypeById: ReadonlyMap<FragmentId, FragmentType> = useMemo(() => {
    const typeMapping = new Map<FragmentId, FragmentType>();
    for (const fragment of representation.fragments) {
      typeMapping.set(fragment.id, fragment.type);
    }
    return typeMapping;
  }, [representation.fragments]);

  const isSelectionOrigin: boolean = props.originRepresentationId === representation.id;
  const onFragmentClick = props.onFragmentClick;

  const handleFragmentClick = useCallback(
    (targetFragmentId: FragmentId): void => {
      onFragmentClick(targetFragmentId, representation.id);
    },
    [onFragmentClick, representation.id],
  );

  return (
    <section className="representation-panel">
      <RepresentationPanelHeader
        stage={representation.stage}
        onHideRepresentation={props.onHideRepresentation}
        headerAction={props.headerAction}
        title={props.title}
      />

      <div className="representation-panel__content">
        {"text" in content ? (
          // A new document needs a fresh editor so its ranges never refer to the previous text.
          <TextRepresentationViewer
            key={content.text}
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
