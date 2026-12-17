import type { TraceTab } from "../../../../application/services/TraceTabService";
import type { RepresentationId } from "../../../../domain/model/representation/RepresentationId";
import type { GraphIndices } from "../../../../domain/services/GraphIndices";
import type { PanelGraph } from "../../../hooks/useTraceGraph";
import { useTraceNavigation } from "../../../hooks/useTraceNavigation";
import type { PreparedSourceTab, RepresentationChoice } from "../../../model/prepareTracePanels";
import { FragmentSelectionStatus } from "../../molecules/FragmentSelectionStatus";
import { RepresentationPanel } from "../representation-panel/RepresentationPanel";
import { RepresentationPanels } from "../representation-panel/RepresentationPanels";

interface TraceRepresentationPanelsProps {
  readonly hidden: boolean;
  readonly graphIndices: GraphIndices;
  readonly panelGraph: PanelGraph;
  readonly traceTabs: readonly TraceTab[];
  readonly sourceTab?: PreparedSourceTab;
  readonly preparedChoices: readonly RepresentationChoice[];
  readonly visibleChoices: readonly RepresentationChoice[];
  readonly onReopenTraceTab: (tabKey: string) => void;
  readonly onHideRepresentation: (representationId: RepresentationId) => void;
}

/** Shares one fragment selection across the source tabs and their prepared viewers. */
export function TraceRepresentationPanels(props: TraceRepresentationPanelsProps) {
  const selection = useTraceNavigation(props.graphIndices, props.traceTabs, props.onReopenTraceTab);

  return (
    <div className="compiler-explorer__workbench" hidden={props.hidden}>
      <FragmentSelectionStatus
        selectedFragmentId={selection.selectedFragmentId}
        labelByFragmentId={props.panelGraph.labelByFragmentId}
      />
      <RepresentationPanels
        label="Compiler Pipeline Workbench"
        choices={props.visibleChoices}
        preparedChoices={props.preparedChoices}
      >
        {({ representation }, hidden) => (
          <RepresentationPanel
            key={representation.id}
            representation={representation}
            hidden={hidden}
            graph={props.panelGraph}
            highlights={hidden ? null : selection.highlights}
            sourceFocus={props.sourceTab?.focusByRepresentationId.get(representation.id)}
            onHideRepresentation={props.onHideRepresentation}
            onFragmentClick={selection.onFragmentClick}
            onFragmentHover={selection.onFragmentHover}
            onFragmentKeyboardPreview={selection.onFragmentKeyboardPreview}
          />
        )}
      </RepresentationPanels>
    </div>
  );
}
