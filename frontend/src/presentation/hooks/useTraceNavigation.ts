import { useCallback, useState } from "react";
import {
  resolveFragmentTraceTabKey,
  type TraceTab,
} from "../../application/services/TraceTabService";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import { useFragmentSelection } from "./useFragmentSelection";

/** Selects a fragment and opens its source tab when shared output has one owner. */
export function useTraceNavigation(
  graphIndices: GraphIndices,
  traceTabs: readonly TraceTab[],
  optimizationSourceFile: string | undefined,
  reopenTraceTab: (tabKey: string) => void,
) {
  const selection = useFragmentSelection(graphIndices);
  const [previousComparison, setPreviousComparison] = useState(optimizationSourceFile);
  // File tabs share output panels. Each optimization comparison has its own viewers.
  if (previousComparison !== optimizationSourceFile) {
    setPreviousComparison(optimizationSourceFile);
    selection.resetView();
  }

  const selectFragment = selection.onFragmentClick;
  const handleFragmentClick = useCallback(
    (targetFragmentId: FragmentId, sourceRepresentationId?: RepresentationId | null): void => {
      selectFragment(targetFragmentId, sourceRepresentationId);
      const selectedRepresentation = graphIndices.representationByFragmentId.get(targetFragmentId);
      // Only shared output needs its source tab resolved through incoming relations.
      if (!selectedRepresentation || selectedRepresentation.sources.length <= 1) {
        return;
      }
      const targetTabKey = resolveFragmentTraceTabKey(targetFragmentId, traceTabs, graphIndices);
      // Keep the current tab when no single matching tab is found.
      if (targetTabKey !== undefined) {
        reopenTraceTab(targetTabKey);
      }
    },
    [selectFragment, graphIndices, traceTabs, reopenTraceTab],
  );

  return { ...selection, onFragmentClick: handleFragmentClick };
}
