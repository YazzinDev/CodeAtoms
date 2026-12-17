import { useCallback, useMemo, useState } from "react";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import { buildTraceTabs, findAdjacentTraceTab } from "../../application/services/TraceTabService";
import type { TraceTab } from "../../application/services/TraceTabService";

export type TraceTabs = ReturnType<typeof useTraceTabs>;

/** Keeps file visibility and selection scoped to the displayed trace. */
export function useTraceTabs(trace: CompilationTrace) {
  const [tabPanel, setTabPanel] = useState({ trace, key: 0 });
  const [closedTabKeys, setClosedTabKeys] = useState<ReadonlySet<string>>(new Set());
  const [focusedTabKey, setFocusedTabKey] = useState<string | null>(null);

  // A new trace needs fresh editors and trees even when tab and representation IDs repeat.
  if (trace !== tabPanel.trace) {
    setTabPanel({ trace, key: tabPanel.key + 1 });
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

  function closeTraceTab(tabKey: string): TraceTab | undefined {
    const replacementTab = findAdjacentTraceTab(openTraceTabs, tabKey);
    // Keep at least one tab available and ignore keys that are not open.
    if (replacementTab === undefined) {
      return undefined;
    }
    // Closing an inactive tab keeps the current tab selected and focused.
    const nextActiveTab =
      activeTraceTab && activeTraceTab.key !== tabKey ? activeTraceTab : replacementTab;
    setFocusedTabKey(nextActiveTab.key);
    setClosedTabKeys((previousClosedKeys) => new Set([...previousClosedKeys, tabKey]));
    return nextActiveTab;
  }

  /** Opens and selects a tab without clearing the selected fragment. */
  const reopenTraceTab = useCallback((tabKey: string): void => {
    setClosedTabKeys((previousClosedKeys) => {
      // Shared output can point to a tab that is already open.
      if (!previousClosedKeys.has(tabKey)) {
        return previousClosedKeys;
      }
      const remainingClosedKeys = new Set(previousClosedKeys);
      remainingClosedKeys.delete(tabKey);
      return remainingClosedKeys;
    });
    setFocusedTabKey(tabKey);
  }, []);

  return {
    tabPanelKey: tabPanel.key,
    traceTabs,
    openTraceTabs,
    closedTraceTabs,
    activeTraceTab,
    selectTraceTab: setFocusedTabKey,
    closeTraceTab,
    reopenTraceTab,
  };
}
