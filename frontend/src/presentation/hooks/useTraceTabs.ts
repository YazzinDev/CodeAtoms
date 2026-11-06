import { useCallback, useMemo, useState } from "react";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import { buildTraceTabs } from "../../application/services/TraceTabService";

/** Keeps file visibility and selection scoped to the displayed trace. */
export function useTraceTabs(trace: CompilationTrace) {
  const [previousTrace, setPreviousTrace] = useState(trace);
  const [closedTabKeys, setClosedTabKeys] = useState<ReadonlySet<string>>(new Set());
  const [focusedTabKey, setFocusedTabKey] = useState<string | null>(null);

  // Tab keys may overlap between projects, so visibility belongs to one trace only.
  if (trace !== previousTrace) {
    setPreviousTrace(trace);
    setClosedTabKeys(new Set());
    setFocusedTabKey(null);
  }

  const traceTabs = useMemo(() => buildTraceTabs(trace), [trace]);
  const openTraceTabs = useMemo(
    () => traceTabs.filter((traceTab) => !closedTabKeys.has(traceTab.key)),
    [traceTabs, closedTabKeys],
  );
  const closedTraceTabs = useMemo(
    () => traceTabs.filter((traceTab) => closedTabKeys.has(traceTab.key)),
    [traceTabs, closedTabKeys],
  );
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

  /** Opens and selects a tab without clearing the selected fragment. */
  const reopenTraceTab = useCallback((tabKey: string): void => {
    setClosedTabKeys((previousClosedKeys) => {
      const remainingClosedKeys = new Set(previousClosedKeys);
      remainingClosedKeys.delete(tabKey);
      return remainingClosedKeys;
    });
    setFocusedTabKey(tabKey);
  }, []);

  return {
    traceTabs,
    openTraceTabs,
    closedTraceTabs,
    activeTraceTab,
    selectTraceTab: setFocusedTabKey,
    closeTraceTab,
    reopenTraceTab,
  };
}
