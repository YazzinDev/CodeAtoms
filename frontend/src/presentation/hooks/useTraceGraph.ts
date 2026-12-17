import { useMemo } from "react";
import { resolveFragmentDepths } from "../../application/services/TraceFocusService";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import { buildGraphIndices } from "../../domain/services/GraphIndexBuilder";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import { buildFragmentLabels } from "../model/buildFragmentLabels";

export type PanelGraph = Pick<
  GraphIndices,
  "fragmentById" | "childrenByFragmentId" | "parentByFragmentId"
> & {
  readonly labelByFragmentId: ReadonlyMap<FragmentId, string>;
  readonly fragmentDepths: ReadonlyMap<FragmentId, number>;
};

/** Panels share labels but navigate only the graph of their own view. */
export function usePanelGraph(
  indices: GraphIndices,
  labelByFragmentId: ReadonlyMap<FragmentId, string>,
): PanelGraph {
  return useMemo(
    () => ({
      fragmentById: indices.fragmentById,
      childrenByFragmentId: indices.childrenByFragmentId,
      parentByFragmentId: indices.parentByFragmentId,
      labelByFragmentId,
      fragmentDepths: resolveFragmentDepths(indices),
    }),
    [indices, labelByFragmentId],
  );
}

export function useTraceGraph(trace: CompilationTrace) {
  const indices = useMemo(() => buildGraphIndices(trace), [trace]);
  const labels = useMemo(() => buildFragmentLabels(trace.representations), [trace]);
  const panelGraph = usePanelGraph(indices, labels);
  return { indices, panelGraph };
}
