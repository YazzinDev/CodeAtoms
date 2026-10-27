import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace.ts";
import type { Representation } from "../../../domain/model/representation/Representation.ts";
import type { RepresentationId } from "../../../domain/model/representation/RepresentationId.ts";
import { buildGraphIndices } from "../../../domain/services/GraphIndexBuilder.ts";
import type { GraphIndices } from "../../../domain/services/GraphIndices.ts";
import { compiledExampleTrace } from "../../../infrastructure/demo/compiledExampleTrace";
import { demoTrace } from "../../../infrastructure/demo/demoTrace.ts";
import { demoTraceFull } from "../../../infrastructure/demo/demoTraceFull.ts";
import { useFragmentSelection } from "../../hooks/useFragmentSelection.ts";
import type { FragmentSelection } from "../../hooks/useFragmentSelection.ts";
import { useRelatedFragments } from "../../hooks/useRelatedFragmentIds.ts";
import type { RelatedFragments } from "../../hooks/useRelatedFragmentIds.ts";
import {
  PIPELINE_PRESETS,
  type PipelinePreset,
  type PresetKey,
} from "../../../application/services/PipelinePresetService.ts";
import { RepresentationPanel } from "../organisms/RepresentationPanel.tsx";
import { ExplorerHeader, type ExampleSelectionKey } from "../organisms/ExplorerHeader";
import { TraceTabBar } from "../organisms/TraceTabBar";
import { ExplorerFooter } from "../organisms/ExplorerFooter";
import "./CompilerExplorerPage.css";

import { Stage } from "../../../domain/model/representation/Stage";
import {
  resolveRepresentationFragments,
  resolveFragmentDepths,
} from "../../../application/services/TraceFocusService";

import { buildTraceTabs, belongsToTraceTab } from "../../../application/services/TraceTabService";

interface CompilerExplorerPageProps {
  readonly fileActions?: ReactNode;
  readonly notice?: ReactNode;
  readonly onCancelCompilation?: () => void;
  readonly trace?: CompilationTrace;
}

// Match supplied trace reference to known preset key
function resolveExampleSelectionKey(candidateTrace: CompilationTrace): ExampleSelectionKey {
  // The saved backend example is also the fallback when the last file tab closes.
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
 * within a full-height, horizontally scrolling desktop workbench.
 */
export function CompilerExplorerPage(props: CompilerExplorerPageProps) {
  const [activeTrace, setActiveTrace] = useState<CompilationTrace>(
    () => props.trace ?? compiledExampleTrace,
  );
  const [selectedExampleKey, setSelectedExampleKey] = useState<ExampleSelectionKey>(() =>
    resolveExampleSelectionKey(props.trace ?? compiledExampleTrace),
  );
  const [focusedTabKey, setFocusedTabKey] = useState<string | null>(null);
  const [closedTabKeys, setClosedTabKeys] = useState<ReadonlySet<string>>(new Set());
  const [activePresetKey, setActivePresetKey] = useState<PresetKey>("all");
  const [hiddenRepresentationIds, setHiddenRepresentationIds] = useState<
    ReadonlySet<RepresentationId>
  >(new Set());

  const fileTabId = useId();
  const workbenchId = useId();

  // Keep internal state aligned when parent component switches trace prop directly
  const [previousTraceProp, setPreviousTraceProp] = useState<CompilationTrace | undefined>(
    props.trace,
  );
  if (props.trace !== previousTraceProp) {
    setPreviousTraceProp(props.trace);
    setClosedTabKeys(new Set());
    setFocusedTabKey(null);
    if (props.trace) {
      setActiveTrace(props.trace);
      setSelectedExampleKey(resolveExampleSelectionKey(props.trace));
      setHiddenRepresentationIds(new Set());
      setActivePresetKey("all");
    }
  }

  const graphIndices: GraphIndices = useMemo(() => buildGraphIndices(activeTrace), [activeTrace]);

  const traceTabs = useMemo(() => buildTraceTabs(activeTrace), [activeTrace]);
  const openTraceTabs = useMemo(
    () => traceTabs.filter((traceTab) => !closedTabKeys.has(traceTab.key)),
    [traceTabs, closedTabKeys],
  );
  const activeTraceTab = useMemo(
    () => openTraceTabs.find((traceTab) => traceTab.key === focusedTabKey) ?? openTraceTabs[0],
    [openTraceTabs, focusedTabKey],
  );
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

  const representations: readonly Representation[] = activeTrace.representations;

  const applicablePresets: readonly PipelinePreset[] = useMemo(
    () =>
      PIPELINE_PRESETS.filter((candidatePreset: PipelinePreset) =>
        candidatePreset.isApplicableToRepresentations(activeTrace.representations),
      ),
    [activeTrace.representations],
  );

  // All ways of opening a trace reset view choices that belong to the old project.
  const onCancelCompilation = props.onCancelCompilation;
  const displayCompilationTrace = useCallback(
    (trace: CompilationTrace): void => {
      onCancelCompilation?.();
      setActiveTrace(trace);
      setSelectedExampleKey(resolveExampleSelectionKey(trace));
      setHiddenRepresentationIds(new Set());
      setClosedTabKeys(new Set());
      setFocusedTabKey(null);
      setActivePresetKey("all");
    },
    [onCancelCompilation],
  );

  const handleExampleSelection = useCallback(
    (chosenKey: ExampleSelectionKey): void => {
      const exampleTraces = {
        example: compiledExampleTrace,
        "demo-array": demoTrace,
        "demo-folding": demoTraceFull,
      };
      // The custom option labels a compiled trace and does not open another document.
      if (chosenKey !== "custom") {
        displayCompilationTrace(exampleTraces[chosenKey]);
      }
    },
    [displayCompilationTrace],
  );

  function closeTraceTab(tabKey: string): void {
    // Closing the last view opens the example instead of an empty start screen.
    if (openTraceTabs.length === 1) {
      displayCompilationTrace(compiledExampleTrace);
      return;
    }
    setClosedTabKeys(new Set([...closedTabKeys, tabKey]));
  }

  const handlePipelinePresetSelection = useCallback(
    (chosenPresetKey: PresetKey): void => {
      setActivePresetKey(chosenPresetKey);
      const targetPreset = PIPELINE_PRESETS.find(
        (candidatePreset) => candidatePreset.key === chosenPresetKey,
      );
      if (targetPreset) {
        const nextHiddenIds = targetPreset.getHiddenRepresentationIds(activeTrace.representations);
        setHiddenRepresentationIds(nextHiddenIds);
      }
    },
    [activeTrace.representations],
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

  const visibleRepresentations: readonly Representation[] = useMemo(
    () =>
      representations.filter((representation) => {
        // Closed panels stay hidden independently of which source file is focused.
        if (hiddenRepresentationIds.has(representation.id)) {
          return false;
        }
        // Older demo traces have no file grouping and show their complete pipeline.
        if (activeTraceTab === undefined) {
          return true;
        }
        return belongsToTraceTab(representation, activeTraceTab);
      }),
    [representations, hiddenRepresentationIds, activeTraceTab],
  );

  return (
    <main className="compiler-explorer">
      <ExplorerHeader
        fileActions={props.fileActions}
        selectedExampleKey={selectedExampleKey}
        activePresetKey={activePresetKey}
        applicablePresets={applicablePresets}
        hiddenRepresentationCount={hiddenRepresentationIds.size}
        onSelectExample={handleExampleSelection}
        onSelectPipelinePreset={handlePipelinePresetSelection}
        onRestoreAllRepresentations={handleRestoreAllRepresentations}
      />
      {props.notice}
      <TraceTabBar
        tabs={openTraceTabs}
        activeTabKey={activeTraceTab?.key}
        tabIdPrefix={fileTabId}
        panelId={workbenchId}
        onSelectTraceTab={setFocusedTabKey}
        onCloseTraceTab={closeTraceTab}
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
        <div
          className="compiler-explorer__workbench"
          role="region"
          aria-label="Compiler Pipeline Workbench"
        >
          {visibleRepresentations.map((representation) => (
            <RepresentationPanel
              key={representation.id}
              representation={representation}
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
              onHideRepresentation={() => handleToggleRepresentationVisibility(representation.id)}
              onFragmentClick={fragmentSelection.onFragmentClick}
              onFragmentHover={fragmentSelection.onFragmentHover}
            />
          ))}
        </div>
      </div>
      <ExplorerFooter
        selectedFragmentId={fragmentSelection.selectedFragmentId}
        previewFragmentId={fragmentSelection.previewFragmentId}
        graphIndices={graphIndices}
      />
    </main>
  );
}
