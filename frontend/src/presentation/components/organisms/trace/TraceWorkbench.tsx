import { useId, useMemo } from "react";
import type { CompilationTrace } from "../../../../domain/model/compilation/CompilationTrace";
import { useRepresentationVisibility } from "../../../hooks/useRepresentationVisibility";
import { useTraceGraph } from "../../../hooks/useTraceGraph";
import type { TraceTabs } from "../../../hooks/useTraceTabs";
import { prepareTracePanels } from "../../../model/prepareTracePanels";
import { TraceTabBar } from "../TraceTabBar";
import { TraceRepresentationPanels } from "./TraceRepresentationPanels";
import "./TraceWorkbench.css";

interface TraceWorkbenchProps {
  readonly trace: CompilationTrace;
  readonly tabs: TraceTabs;
  readonly hidden: boolean;
  readonly isCompiling?: boolean;
}

const NO_PANEL_CHOICES = [] as const;

/** Keeps source and comparison viewers mounted while the user switches tabs or edits mappings. */
export function TraceWorkbench({ trace, tabs, hidden, isCompiling }: TraceWorkbenchProps) {
  const tabIdPrefix = useId();
  const panelId = useId();
  const { activeTraceTab, openTraceTabs, traceTabs } = tabs;
  const activeTabId = activeTraceTab && `${tabIdPrefix}-${openTraceTabs.indexOf(activeTraceTab)}`;
  const { indices, panelGraph } = useTraceGraph(trace);
  const preparedPanels = useMemo(
    () => prepareTracePanels(trace, traceTabs, indices),
    [trace, traceTabs, indices],
  );
  const sourceTab = activeTraceTab && preparedPanels.sourceTabs.get(activeTraceTab.key);
  const tabChoices =
    sourceTab?.choices ?? (activeTraceTab ? NO_PANEL_CHOICES : preparedPanels.choices);
  const visibility = useRepresentationVisibility(tabChoices);

  return (
    <div className="compiler-explorer__trace-content" hidden={hidden}>
      <TraceTabBar
        tabs={openTraceTabs}
        activeTabKey={activeTraceTab?.key}
        tabIdPrefix={tabIdPrefix}
        panelId={panelId}
        closedTabs={tabs.closedTraceTabs}
        hiddenRepresentations={visibility.hiddenRepresentations}
        onSelectTraceTab={tabs.selectTraceTab}
        onReopenTraceTab={tabs.reopenTraceTab}
        onCloseTraceTab={(tabKey) => tabs.closeTraceTab(tabKey)?.key}
        onReopenRepresentation={visibility.toggleVisibility}
      />
      <div
        key={tabs.tabPanelKey}
        className="compiler-explorer__file-window"
        id={panelId}
        role="tabpanel"
        aria-busy={isCompiling}
        aria-labelledby={activeTabId}
      >
        <TraceRepresentationPanels
          trace={trace}
          tabs={tabs}
          graphIndices={indices}
          panelGraph={panelGraph}
          sourceTab={sourceTab}
          preparedChoices={preparedPanels.choices}
          visibleChoices={visibility.visibleChoices}
          onHideRepresentation={visibility.toggleVisibility}
        />
      </div>
    </div>
  );
}
