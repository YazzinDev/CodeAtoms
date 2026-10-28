import { useMemo, useState } from "react";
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
  const openTraceTabs = traceTabs.filter((traceTab) => !closedTabKeys.has(traceTab.key));
  const closedTraceTabs = traceTabs.filter((traceTab) => closedTabKeys.has(traceTab.key));
  const activeTraceTab =
    openTraceTabs.find((traceTab) => traceTab.key === focusedTabKey) ?? openTraceTabs[0];

  function closeTraceTab(tabKey: string): void {
    // Keep at least one tab available for traces that provide file tabs.
    if (openTraceTabs.length <= 1) {
      return;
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

  return {
    openTraceTabs,
    closedTraceTabs,
    activeTraceTab,
    selectTraceTab: setFocusedTabKey,
    closeTraceTab,
    reopenTraceTab,
  };
}
