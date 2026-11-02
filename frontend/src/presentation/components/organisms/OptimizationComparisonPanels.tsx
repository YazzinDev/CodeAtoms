import { useMemo } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import {
  resolveOptimizationComparison,
  scopeOptimizationGraph,
} from "../../../application/services/OptimizationComparisonService";
import { resolveFragmentDepths } from "../../../application/services/TraceFocusService";
import { useFragmentSelection } from "../../hooks/useFragmentSelection";
import { useRelatedFragments } from "../../hooks/useRelatedFragmentIds";
import { RepresentationPanel } from "./RepresentationPanel";
import "./OptimizationComparisonPanels.css";

/** Keeps fragment selection inside the selected step's four views. */
export function OptimizationComparisonPanels({
  trace,
  optimizationStep,
  graphIndices,
}: {
  readonly trace: CompilationTrace;
  readonly optimizationStep: OptimizationStep;
  readonly graphIndices: GraphIndices;
}) {
  // Resolve the four states and changed fragments recorded for this step.
  const comparison = useMemo(
    () => resolveOptimizationComparison(trace, optimizationStep, graphIndices),
    [trace, optimizationStep, graphIndices],
  );

  // Keep fragment navigation inside the four displayed representations.
  const scopedComparisonGraphIndices = useMemo(
    () => scopeOptimizationGraph(graphIndices, comparison),
    [graphIndices, comparison],
  );
  const fragmentDepths = useMemo(
    () => resolveFragmentDepths(scopedComparisonGraphIndices),
    [scopedComparisonGraphIndices],
  );
  const comparisonSelection = useFragmentSelection(scopedComparisonGraphIndices);
  const scopedComparisonRelatedFragments = useRelatedFragments(
    scopedComparisonGraphIndices,
    comparisonSelection.selectedFragmentId,
  );
  const scopedComparisonPreviewFragments = useRelatedFragments(
    scopedComparisonGraphIndices,
    comparisonSelection.previewFragmentId,
  );

  // Before and after panels share their side's changed fragments.
  const panels = useMemo(
    () => [
      {
        representation: comparison.beforeJack,
        title: "JACK before",
        decoration: {
          fragmentIds: comparison.beforeFragments,
          className: "optimization-change--before",
        },
      },
      {
        representation: comparison.beforeAst,
        title: "AST before",
        decoration: {
          fragmentIds: comparison.beforeFragments,
          className: "optimization-change--before",
        },
      },
      {
        representation: comparison.afterAst,
        title: "AST after",
        decoration: {
          fragmentIds: comparison.afterFragments,
          className: "optimization-change--after",
        },
      },
      {
        representation: comparison.afterJack,
        title: "JACK after",
        decoration: {
          fragmentIds: comparison.afterFragments,
          className: "optimization-change--after",
        },
      },
    ],
    [comparison],
  );
  return (
    <div className="optimization-comparison__panels" aria-label="Before and after comparison">
      {panels.map((panel) => (
        <RepresentationPanel
          key={panel.representation.id}
          representation={panel.representation}
          title={panel.title}
          fragmentDecoration={panel.decoration}
          fragmentDepths={fragmentDepths}
          selectedDirectFragmentIds={scopedComparisonRelatedFragments.directFragmentIds}
          selectedContextualFragmentIds={scopedComparisonRelatedFragments.contextualFragmentIds}
          previewDirectFragmentIds={scopedComparisonPreviewFragments.directFragmentIds}
          previewContextualFragmentIds={scopedComparisonPreviewFragments.contextualFragmentIds}
          hoveredFragmentId={comparisonSelection.hoveredFragmentId}
          originRepresentationId={comparisonSelection.originRepresentationId}
          onFragmentClick={comparisonSelection.onFragmentClick}
          onFragmentHover={comparisonSelection.onFragmentHover}
        />
      ))}
    </div>
  );
}
