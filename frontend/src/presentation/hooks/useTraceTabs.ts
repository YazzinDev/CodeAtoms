import { useMemo, useState } from "react";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import { buildTraceTabs, type TraceTab } from "../../application/services/TraceTabService";

/** Keeps file visibility and selection scoped to the displayed trace. */
export function useTraceTabs(trace: CompilationTrace) {
  const [previousTrace, setPreviousTrace] = useState(trace);
  const [closedTabKeys, setClosedTabKeys] = useState<ReadonlySet<string>>(new Set());
  const [focusedTabKey, setFocusedTabKey] = useState<string | null>(null);
  const [optimizationTabs, setOptimizationTabs] = useState<readonly TraceTab[]>([]);

  // Tab keys may overlap between projects, so visibility belongs to one trace only.
  if (trace !== previousTrace) {
    setPreviousTrace(trace);
    setClosedTabKeys(new Set());
    setFocusedTabKey(null);
    setOptimizationTabs([]);
  }

  const sourceTabs = useMemo(() => buildTraceTabs(trace), [trace]);
  const traceTabs = [...sourceTabs, ...optimizationTabs];
  const openTraceTabs = traceTabs.filter((traceTab) => !closedTabKeys.has(traceTab.key));
  const closedTraceTabs = traceTabs.filter((traceTab) => closedTabKeys.has(traceTab.key));
  const activeTraceTab =
    openTraceTabs.find((traceTab) => traceTab.key === focusedTabKey) ?? openTraceTabs[0];

  function closeTraceTab(tabKey: string): void {
    // Keep at least one tab available for traces that provide file tabs.
    if (openTraceTabs.length <= 1) {
      return;
    }
    // Closing a comparison returns to its source when that tab is still open.
    const closingTab = openTraceTabs.find((traceTab) => traceTab.key === tabKey);
    const sourceTabKey = `source:${closingTab?.optimizationSourceFile}`;
    if (
      closingTab?.optimizationSourceFile &&
      activeTraceTab?.key === tabKey &&
      openTraceTabs.some((traceTab) => traceTab.key === sourceTabKey)
    ) {
      setFocusedTabKey(sourceTabKey);
    }
    setClosedTabKeys((previousClosedKeys) => new Set([...previousClosedKeys, tabKey]));
  }

  function reopenTraceTab(tabKey: string): void {
    setClosedTabKeys((previousClosedKeys) => {
      const remainingClosedKeys = new Set(previousClosedKeys);
      remainingClosedKeys.delete(tabKey);
      return remainingClosedKeys;
    });
    setFocusedTabKey(tabKey);
  }

  function openOptimizationTab(sourceFile: string): void {
    const tabKey = `optimization:${sourceFile}`;
    // Both optimized panels reuse this tab, including after it has been closed.
    setOptimizationTabs((previousTabs) => {
      if (previousTabs.some((traceTab) => traceTab.key === tabKey)) {
        return previousTabs;
      }
      return [
        ...previousTabs,
        {
          key: tabKey,
          label: `Optimizations: ${sourceFile}`,
          representations: [],
          optimizationSourceFile: sourceFile,
        },
      ];
    });
    reopenTraceTab(tabKey);
  }

  return {
    openTraceTabs,
    closedTraceTabs,
    activeTraceTab,
    selectTraceTab: setFocusedTabKey,
    closeTraceTab,
    reopenTraceTab,
    openOptimizationTab,
  };
}
