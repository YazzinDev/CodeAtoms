import { useCallback, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace.ts";
import type { Representation } from "../../../domain/model/representation/Representation.ts";
import type { RepresentationId } from "../../../domain/model/representation/RepresentationId.ts";
import { buildGraphIndices } from "../../../domain/services/GraphIndexBuilder.ts";
import type { GraphIndices } from "../../../domain/services/GraphIndices.ts";
import { compiledExampleTrace } from "../../../infrastructure/demo/compiledExampleTrace";
import { demoTrace } from "../../../infrastructure/demo/demoTrace.ts";
import { demoTraceFull } from "../../../infrastructure/demo/demoTraceFull.ts";
import { useTraceTabs } from "../../hooks/useTraceTabs";
import { useFragmentSelection } from "../../hooks/useFragmentSelection.ts";
import type { FragmentSelection } from "../../hooks/useFragmentSelection.ts";
import { useRelatedFragments } from "../../hooks/useRelatedFragmentIds.ts";
import type { RelatedFragments } from "../../hooks/useRelatedFragmentIds.ts";
import {
  PIPELINE_PRESETS,
  type PipelinePreset,
  type PresetKey,
} from "../../../application/services/PipelinePresetService.ts";
import { RepresentationPanel } from "../organisms/representation-panel/RepresentationPanel.tsx";
import { Throbber } from "../atoms/Throbber";
import { Button } from "../atoms/Button";
import { ExplorerHeader, type ExampleSelectionKey } from "../organisms/ExplorerHeader";
import { TraceTabBar } from "../organisms/TraceTabBar";
import { ExplorerFooter } from "../organisms/ExplorerFooter";
import { OptimizationComparisonView } from "../organisms/OptimizationComparisonView";
import "./CompilerExplorerPage.css";
import "../organisms/representation-panel/representationPanels.css";

import { Stage } from "../../../domain/model/representation/Stage";
import {
  resolveRepresentationFragments,
  resolveFragmentDepths,
} from "../../../application/services/TraceFocusService";

import { selectMainViewRepresentations } from "../../../application/services/TraceTabService";

interface CompilerExplorerPageProps {
  readonly loadingMessage?: string;
  readonly fileActions?: ReactNode;
  readonly notice?: ReactNode;
  readonly onDisplayTrace?: (trace: CompilationTrace) => void;
  readonly trace?: CompilationTrace;
}

const EMPTY_TRACE: CompilationTrace = { representations: [], relations: [], optimizationSteps: [] };

// Match supplied trace reference to known preset key
function resolveExampleSelectionKey(candidateTrace: CompilationTrace): ExampleSelectionKey {
  // Known examples are identified by their shared trace references.
  if (candidateTrace === compiledExampleTrace) {
    return "example";
  }
  if (candidateTrace === demoTrace) {
    return "demo-array";
  }
  if (candidateTrace === demoTraceFull) {
    return "demo-folding";
  }
  return "custom";
}

/**
 * Coordinates compiler representations, hierarchical selection, and preview
 * within a full-height workbench with independently scrolling representations.
 */
export function CompilerExplorerPage(props: CompilerExplorerPageProps) {
  const activeTrace = props.loadingMessage ? EMPTY_TRACE : (props.trace ?? compiledExampleTrace);
  const selectedExampleKey = resolveExampleSelectionKey(activeTrace);
  const [activePresetKey, setActivePresetKey] = useState<PresetKey>("all");
  const [hiddenRepresentationIds, setHiddenRepresentationIds] = useState<
    ReadonlySet<RepresentationId>
  >(new Set());
  const [previousTrace, setPreviousTrace] = useState(activeTrace);
  const [selectedOptimizationStepBySource, setSelectedOptimizationStepBySource] = useState<
    ReadonlyMap<string, string>
  >(new Map());
  // View choices apply only to the trace for which they were selected.
  if (activeTrace !== previousTrace) {
    setPreviousTrace(activeTrace);
    setHiddenRepresentationIds(new Set());
    setActivePresetKey("all");
    setSelectedOptimizationStepBySource(new Map());
  }

  const fileTabId = useId();
  const workbenchId = useId();
  const {
    openTraceTabs,
    closedTraceTabs,
    activeTraceTab,
    selectTraceTab,
    closeTraceTab,
    reopenTraceTab,
    openOptimizationTab,
  } = useTraceTabs(activeTrace);
  const graphIndices: GraphIndices = useMemo(() => buildGraphIndices(activeTrace), [activeTrace]);

  const focusedTabFragments = useMemo(() => {
    // Muting is scoped to a tab only when that tab supplies fragments to focus.
    if (activeTraceTab === undefined) {
      return undefined;
    }

    return resolveRepresentationFragments(activeTraceTab.representations, graphIndices);
  }, [activeTraceTab, graphIndices]);
  const fragmentDepths = useMemo(() => resolveFragmentDepths(graphIndices), [graphIndices]);

  const fragmentSelection: FragmentSelection = useFragmentSelection(graphIndices);

  const relatedFragments: RelatedFragments = useRelatedFragments(
    graphIndices,
    fragmentSelection.selectedFragmentId,
  );

  // All views receive the same preview relationships, separate from the selection.
  const previewRelatedFragments: RelatedFragments = useRelatedFragments(
    graphIndices,
    fragmentSelection.previewFragmentId,
  );

  // Presets and panels use the final views while graph navigation keeps the full trace.
  const tabRepresentations = useMemo(
    () => selectMainViewRepresentations(activeTrace, activeTraceTab),
    [activeTrace, activeTraceTab],
  );
  const applicablePresets: readonly PipelinePreset[] = useMemo(
    () =>
      PIPELINE_PRESETS.filter((candidatePreset: PipelinePreset) =>
        candidatePreset.isApplicableToRepresentations(tabRepresentations),
      ),
    [tabRepresentations],
  );
  const displayedPresetKey = applicablePresets.some((preset) => preset.key === activePresetKey)
    ? activePresetKey
    : "all";

  function handleExampleSelection(exampleKey: ExampleSelectionKey): void {
    // Custom labels an existing compiled trace and does not select an example.
    if (exampleKey === "custom") {
      return;
    }
    const exampleTraces: Record<Exclude<ExampleSelectionKey, "custom">, CompilationTrace> = {
      example: compiledExampleTrace,
      "demo-array": demoTrace,
      "demo-folding": demoTraceFull,
    };
    props.onDisplayTrace?.(exampleTraces[exampleKey]);
  }

  const handlePipelinePresetSelection = useCallback(
    (chosenPresetKey: PresetKey): void => {
      setActivePresetKey(chosenPresetKey);
      const targetPreset = PIPELINE_PRESETS.find(
        (candidatePreset) => candidatePreset.key === chosenPresetKey,
      );
      if (targetPreset) {
        const nextHiddenIds = targetPreset.getHiddenRepresentationIds(tabRepresentations);
        setHiddenRepresentationIds(nextHiddenIds);
      }
    },
    [tabRepresentations],
  );

  const handleToggleRepresentationVisibility = useCallback(
    (representationId: RepresentationId): void => {
      setHiddenRepresentationIds((previousHiddenIds) => {
        const nextHiddenIds = new Set(previousHiddenIds);
        if (nextHiddenIds.has(representationId)) {
          nextHiddenIds.delete(representationId);
        } else {
          nextHiddenIds.add(representationId);
        }
        return nextHiddenIds;
      });
    },
    [],
  );

  const handleRestoreAllRepresentations = useCallback((): void => {
    setHiddenRepresentationIds(new Set());
    setActivePresetKey("all");
  }, []);

  function handleSelectTraceTab(traceTabKey: string): void {
    // A different file can have different stages and presets.
    if (traceTabKey !== activeTraceTab?.key) {
      handleRestoreAllRepresentations();
    }
    selectTraceTab(traceTabKey);
  }

  function handleCloseTraceTab(traceTabKey: string): void {
    // Closing the active file selects another file with its own available stages.
    if (traceTabKey === activeTraceTab?.key) {
      handleRestoreAllRepresentations();
    }
    closeTraceTab(traceTabKey);
  }

  function handleReopenTraceTab(traceTabKey: string): void {
    handleRestoreAllRepresentations();
    reopenTraceTab(traceTabKey);
  }

  function handleOpenOptimizations(sourceFile: string): void {
    handleRestoreAllRepresentations();
    openOptimizationTab(sourceFile);
  }

  function handleSelectOptimizationStep(sourceFile: string, relationId: string): void {
    // Keep each file's selected step when switching between tabs.
    setSelectedOptimizationStepBySource((previousSelection) =>
      new Map(previousSelection).set(sourceFile, relationId),
    );
  }

  const visibleRepresentations: readonly Representation[] = useMemo(
    () =>
      tabRepresentations.filter((representation) => {
        // Closed panels stay hidden independently of which source file is focused.
        if (hiddenRepresentationIds.has(representation.id)) {
          return false;
        }
        return true;
      }),
    [tabRepresentations, hiddenRepresentationIds],
  );

  return (
    <main className="compiler-explorer">
      <ExplorerHeader
        fileActions={props.fileActions}
        isBusy={Boolean(props.loadingMessage)}
        selectedExampleKey={selectedExampleKey}
        activePresetKey={displayedPresetKey}
        applicablePresets={applicablePresets}
        hiddenRepresentationCount={hiddenRepresentationIds.size}
        showPipelineControls={!activeTraceTab?.optimizationSourceFile}
        onSelectExample={handleExampleSelection}
        onSelectPipelinePreset={handlePipelinePresetSelection}
        onRestoreAllRepresentations={handleRestoreAllRepresentations}
      />
      {props.loadingMessage ? (
        <div className="compiler-explorer__loading" aria-busy="true" aria-label="Workspace">
          <Throbber />
          <span role="status">{props.loadingMessage}</span>
        </div>
      ) : (
        <>
          {props.notice}
          <TraceTabBar
            tabs={openTraceTabs}
            activeTabKey={activeTraceTab?.key}
            tabIdPrefix={fileTabId}
            panelId={workbenchId}
            closedTabs={closedTraceTabs}
            onSelectTraceTab={handleSelectTraceTab}
            onReopenTraceTab={handleReopenTraceTab}
            onCloseTraceTab={handleCloseTraceTab}
          />
          <div
            className="compiler-explorer__file-window"
            id={workbenchId}
            role="tabpanel"
            aria-labelledby={
              activeTraceTab === undefined
                ? undefined
                : `${fileTabId}-${openTraceTabs.indexOf(activeTraceTab)}`
            }
          >
            {activeTraceTab?.optimizationSourceFile ? (
              <OptimizationComparisonView
                key={activeTraceTab.key}
                trace={activeTrace}
                sourceFile={activeTraceTab.optimizationSourceFile}
                graphIndices={graphIndices}
                selectedRelationId={selectedOptimizationStepBySource.get(
                  activeTraceTab.optimizationSourceFile,
                )}
                onSelectOptimizationStep={(relationId) =>
                  handleSelectOptimizationStep(activeTraceTab.optimizationSourceFile!, relationId)
                }
              />
            ) : (
              <div
                className="compiler-explorer__workbench representation-panels"
                style={{ "--panel-count": visibleRepresentations.length || 1 } as CSSProperties}
                role="region"
                aria-label="Compiler Pipeline Workbench"
              >
                {visibleRepresentations.map((representation) => (
                  <RepresentationPanel
                    key={representation.id}
                    representation={representation}
                    fragmentById={graphIndices.fragmentById}
                    fragmentDepths={fragmentDepths}
                    sourceFileFragments={
                      representation.stage === Stage.HACK || representation.stage === Stage.BINARY
                        ? focusedTabFragments
                        : undefined
                    }
                    selectedDirectFragmentIds={relatedFragments.directFragmentIds}
                    selectedContextualFragmentIds={relatedFragments.contextualFragmentIds}
                    previewDirectFragmentIds={previewRelatedFragments.directFragmentIds}
                    previewContextualFragmentIds={previewRelatedFragments.contextualFragmentIds}
                    hoveredFragmentId={fragmentSelection.hoveredFragmentId}
                    originRepresentationId={fragmentSelection.originRepresentationId}
                    onHideRepresentation={() =>
                      handleToggleRepresentationVisibility(representation.id)
                    }
                    headerAction={
                      (representation.stage === Stage.OPTIMIZED_AST ||
                        representation.stage === Stage.OPTIMIZED_JACK) &&
                      representation.sourceFile &&
                      activeTrace.optimizationSteps.some(
                        (step) => step.sourceFile === representation.sourceFile,
                      ) ? (
                        <Button onClick={() => handleOpenOptimizations(representation.sourceFile!)}>
                          Optimizations
                        </Button>
                      ) : undefined
                    }
                    onFragmentClick={fragmentSelection.onFragmentClick}
                    onFragmentHover={fragmentSelection.onFragmentHover}
                  />
                ))}
              </div>
            )}
          </div>
          <ExplorerFooter
            showOptimizationChanges={Boolean(activeTraceTab?.optimizationSourceFile)}
          />
        </>
      )}
    </main>
  );
}
