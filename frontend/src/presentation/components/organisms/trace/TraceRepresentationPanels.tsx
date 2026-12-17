import type { CompilationTrace } from "../../../../domain/model/compilation/CompilationTrace";
import type { RepresentationId } from "../../../../domain/model/representation/RepresentationId";
import type { GraphIndices } from "../../../../domain/services/GraphIndices";
import type { PanelGraph } from "../../../hooks/useTraceGraph";
import { useTraceNavigation } from "../../../hooks/useTraceNavigation";
import type { TraceTabs } from "../../../hooks/useTraceTabs";
import type { PreparedSourceTab, RepresentationChoice } from "../../../model/prepareTracePanels";
import { FragmentSelectionStatus } from "../../molecules/FragmentSelectionStatus";
import { OptimizationComparisonView } from "../OptimizationComparisonView";
import { RepresentationPanel } from "../representation-panel/RepresentationPanel";
import { RepresentationPanels } from "../representation-panel/RepresentationPanels";

interface TraceRepresentationPanelsProps {
  readonly trace: CompilationTrace;
  readonly tabs: Pick<TraceTabs, "activeTraceTab" | "traceTabs" | "reopenTraceTab">;
  readonly graphIndices: GraphIndices;
  readonly panelGraph: PanelGraph;
  readonly sourceTab?: PreparedSourceTab;
  readonly preparedChoices: readonly RepresentationChoice[];
  readonly visibleChoices: readonly RepresentationChoice[];
  readonly onHideRepresentation: (representationId: RepresentationId) => void;
}

/** Shares one selection across all source tabs and optimization steps of a trace. */
export function TraceRepresentationPanels(props: TraceRepresentationPanelsProps) {
  const { activeTraceTab, traceTabs, reopenTraceTab } = props.tabs;
  const { selectedFragmentId, originChange, highlights, resetView, ...handlers } =
    useTraceNavigation(
      props.graphIndices,
      traceTabs,
      activeTraceTab?.optimizationSourceFile,
      reopenTraceTab,
    );

  return (
    <>
      <FragmentSelectionStatus
        selectedFragmentId={selectedFragmentId}
        labelByFragmentId={props.panelGraph.labelByFragmentId}
        parentByFragmentId={props.panelGraph.parentByFragmentId}
        optimizationChange={originChange}
      />
      <div
        className="compiler-explorer__workbench"
        hidden={activeTraceTab?.optimizationSourceFile !== undefined}
      >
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
              highlights={hidden ? null : highlights}
              sourceFocus={props.sourceTab?.focusByRepresentationId.get(representation.id)}
              onHideRepresentation={props.onHideRepresentation}
              {...handlers}
            />
          )}
        </RepresentationPanels>
      </div>
      {traceTabs.map(
        (tab) =>
          tab.optimizationSourceFile !== undefined && (
            <OptimizationComparisonView
              key={tab.key}
              trace={props.trace}
              sourceFile={tab.optimizationSourceFile}
              graphIndices={props.graphIndices}
              panelGraph={props.panelGraph}
              highlights={tab === activeTraceTab ? highlights : null}
              resetView={resetView}
              {...handlers}
            />
          ),
      )}
    </>
  );
}
