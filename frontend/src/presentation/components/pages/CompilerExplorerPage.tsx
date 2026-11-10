import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace.ts";
import type { Representation } from "../../../domain/model/representation/Representation.ts";
import type { RepresentationId } from "../../../domain/model/representation/RepresentationId.ts";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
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
  type PresetKey,
} from "../../../application/services/PipelinePresetService.ts";
import { RepresentationPanel } from "../organisms/representation-panel/RepresentationPanel.tsx";
import { RepresentationPanels } from "../organisms/representation-panel/RepresentationPanels";
import { Throbber } from "../atoms/Throbber";
import { ExplorerHeader, type ExampleSelectionKey } from "../organisms/ExplorerHeader";
import { TraceTabBar } from "../organisms/TraceTabBar";
import { ExplorerFooter } from "../organisms/ExplorerFooter";
import { FragmentSelectionStatus } from "../molecules/FragmentSelectionStatus";
import { OptimizationComparisonView } from "../organisms/OptimizationComparisonView";
import "./CompilerExplorerPage.css";
import "../organisms/representation-panel/representationPanels.css";

import {
  resolveRepresentationFragments,
  resolveFragmentDepths,
} from "../../../application/services/TraceFocusService";

import {
  selectMainViewRepresentations,
  resolveFragmentTraceTabKey,
} from "../../../application/services/TraceTabService";

interface CompilerExplorerPageProps {
  readonly loadingMessage?: string;
  readonly fileActions?: ReactNode;
  readonly compilationStatus?: ReactNode;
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
    traceTabs,
    openTraceTabs,
    closedTraceTabs,
    activeTraceTab,
    selectTraceTab,
    closeTraceTab,
    reopenTraceTab,
  } = useTraceTabs(activeTrace);
  const graphIndices: GraphIndices = useMemo(() => buildGraphIndices(activeTrace), [activeTrace]);

  const focusedTabFragments = useMemo(() => {
    // Only shared representations need source-based dimming.
    if (
      activeTraceTab === undefined ||
      !activeTraceTab.representations.some((representation) => representation.sources.length > 1)
    ) {
      return undefined;
    }

    // Shared output also contains other sources, so start from representations owned by this tab.
    return resolveRepresentationFragments(
      activeTraceTab.representations.filter(
        (representation) => representation.sources.length === 1,
      ),
      graphIndices,
    );
  }, [activeTraceTab, graphIndices]);
  const fragmentDepths = useMemo(() => resolveFragmentDepths(graphIndices), [graphIndices]);

  const fragmentSelection: FragmentSelection = useFragmentSelection(graphIndices);
  const selectFragment = fragmentSelection.onFragmentClick;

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

  function handleCloseTraceTab(traceTabKey: string): string | undefined {
    const replacementTab = closeTraceTab(traceTabKey);
    // A different file can have different stages and presets.
    if (replacementTab && replacementTab.key !== activeTraceTab?.key) {
      handleRestoreAllRepresentations();
    }
    return replacementTab?.key;
  }

  const handleReopenTraceTab = useCallback(
    (traceTabKey: string): void => {
      handleRestoreAllRepresentations();
      reopenTraceTab(traceTabKey);
    },
    [handleRestoreAllRepresentations, reopenTraceTab],
  );

  /** Selects a fragment and opens its source tab when shared output has one owner. */
  const handleFragmentClick = useCallback(
    (targetFragmentId: FragmentId, sourceRepresentationId?: RepresentationId): void => {
      selectFragment(targetFragmentId, sourceRepresentationId);
      const selectedRepresentation = graphIndices.representationByFragmentId.get(targetFragmentId);
      // Only shared output needs its source tab resolved through incoming relations.
      if (!selectedRepresentation || selectedRepresentation.sources.length <= 1) {
        return;
      }
      const targetTabKey = resolveFragmentTraceTabKey(targetFragmentId, traceTabs, graphIndices);
      // Keep the current tab when no single matching tab is found.
      if (targetTabKey !== undefined && targetTabKey !== activeTraceTab?.key) {
        handleReopenTraceTab(targetTabKey);
      }
    },
    [selectFragment, graphIndices, traceTabs, activeTraceTab?.key, handleReopenTraceTab],
  );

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
  const hiddenRepresentations: readonly Representation[] = tabRepresentations.filter(
    (representation) => hiddenRepresentationIds.has(representation.id),
  );
  const representationChoices = useMemo(
    () =>
      visibleRepresentations.map((representation) => ({
        value: representation.id,
        label: representation.displayName ?? representation.stage,
      })),
    [visibleRepresentations],
  );

  return (
    <main className="compiler-explorer">
      {!activeTraceTab?.optimizationSourceFile && (
        <FragmentSelectionStatus
          selectedFragmentId={fragmentSelection.selectedFragmentId}
          relatedFragments={relatedFragments}
          graphIndices={graphIndices}
        />
      )}
      <ExplorerHeader
        fileActions={props.fileActions}
        compilationStatus={props.compilationStatus}
        isBusy={Boolean(props.loadingMessage)}
        selectedExampleKey={selectedExampleKey}
        activePresetKey={activePresetKey}
        pipelinePresets={PIPELINE_PRESETS}
        showPipelineControls={!activeTraceTab?.optimizationSourceFile}
        onSelectExample={handleExampleSelection}
        onSelectPipelinePreset={handlePipelinePresetSelection}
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
            hiddenRepresentations={hiddenRepresentations}
            onSelectTraceTab={handleSelectTraceTab}
            onReopenTraceTab={handleReopenTraceTab}
            onCloseTraceTab={handleCloseTraceTab}
            onReopenRepresentation={handleToggleRepresentationVisibility}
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
              <div className="compiler-explorer__workbench">
                <RepresentationPanels
                  key={activeTraceTab?.key}
                  label="Compiler Pipeline Workbench"
                  choices={representationChoices}
                >
                  {visibleRepresentations.map((representation) => (
                    <RepresentationPanel
                      key={representation.id}
                      representation={representation}
                      fragmentById={graphIndices.fragmentById}
                      fragmentDepths={fragmentDepths}
                      sourceFileFragments={
                        representation.sources.length > 1 ? focusedTabFragments : undefined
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
                      onFragmentClick={handleFragmentClick}
                      onFragmentHover={fragmentSelection.onFragmentHover}
                      onFragmentKeyboardPreview={fragmentSelection.onFragmentKeyboardPreview}
                    />
                  ))}
                </RepresentationPanels>
              </div>
            )}
          </div>
        </>
      )}
      <ExplorerFooter showOptimizationChanges={Boolean(activeTraceTab?.optimizationSourceFile)} />
    </main>
  );
}
