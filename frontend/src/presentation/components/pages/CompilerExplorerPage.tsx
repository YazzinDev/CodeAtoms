import type { SelectChoice } from "../molecules/dropdown/selection/SelectionDropdown";
import { useCallback, useId, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace.ts";
import type { RepresentationId } from "../../../domain/model/representation/RepresentationId.ts";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import { buildGraphIndices } from "../../../domain/services/GraphIndexBuilder.ts";
import type { GraphIndices } from "../../../domain/services/GraphIndices.ts";
import { useTraceTabs } from "../../hooks/useTraceTabs";
import { useFragmentSelection } from "../../hooks/useFragmentSelection.ts";
import type { FragmentSelection } from "../../hooks/useFragmentSelection.ts";
import { useRelatedFragments } from "../../hooks/useRelatedFragmentIds.ts";
import type { RelatedFragments } from "../../hooks/useRelatedFragmentIds.ts";
import { RepresentationPanel } from "../organisms/representation-panel/RepresentationPanel.tsx";
import { RepresentationPanels } from "../organisms/representation-panel/RepresentationPanels";
import { Throbber } from "../atoms/Throbber";
import { ExplorerHeader } from "../organisms/ExplorerHeader";
import { TraceTabBar } from "../organisms/TraceTabBar";
import { ExplorerFooter } from "../organisms/ExplorerFooter";
import { FragmentSelectionStatus } from "../molecules/FragmentSelectionStatus";
import { OptimizationComparisonView } from "../organisms/OptimizationComparisonView";
import "./CompilerExplorerPage.css";
import "../organisms/representation-panel/representationPanels.css";

import { prepareTracePanels } from "../../model/prepareTracePanels";
import { buildFragmentLabels } from "../../model/buildFragmentLabels";
import { resolveFragmentDepths } from "../../../application/services/TraceFocusService";

import { resolveFragmentTraceTabKey } from "../../../application/services/TraceTabService";

interface CompilerExplorerPageProps {
  readonly loadingMessage?: string;
  readonly mappingWorkbench?: ReactNode;
  readonly fileActions?: ReactNode;
  readonly compilationStatus?: ReactNode;
  readonly exampleChoices?: readonly SelectChoice<string>[];
  readonly selectedExampleId?: string;
  readonly onSelectExample?: (exampleId: string) => void;
  readonly trace: CompilationTrace;
}

const NO_PANEL_CHOICES = [] as const;
const NO_FRAGMENTS: ReadonlySet<FragmentId> = new Set();
const NO_RELATED_FRAGMENTS: RelatedFragments = {
  directFragmentIds: NO_FRAGMENTS,
  contextualFragmentIds: NO_FRAGMENTS,
};
const EMPTY_TRACE: CompilationTrace = { representations: [], relations: [], optimizationSteps: [] };

/**
 * Coordinates compiler representations, hierarchical selection, and preview
 * within a full-height workbench with independently scrolling representations.
 */
export function CompilerExplorerPage(props: CompilerExplorerPageProps) {
  const activeTrace = props.loadingMessage ? EMPTY_TRACE : props.trace;
  const [hiddenRepresentationIds, setHiddenRepresentationIds] = useState<
    ReadonlySet<RepresentationId>
  >(new Set());
  const [mountedTrace, setMountedTrace] = useState(activeTrace);
  // Release viewer state when a new compilation uses the same representation IDs.
  useLayoutEffect(() => setMountedTrace(activeTrace), [activeTrace]);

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
  const labelByFragmentId = useMemo(
    () => buildFragmentLabels(activeTrace.representations),
    [activeTrace],
  );

  const preparedPanels = useMemo(
    () => prepareTracePanels(activeTrace, traceTabs, graphIndices),
    [activeTrace, traceTabs, graphIndices],
  );
  const sourceTab = activeTraceTab && preparedPanels.sourceTabs.get(activeTraceTab.key);
  const tabChoices =
    sourceTab?.choices ?? (activeTraceTab ? NO_PANEL_CHOICES : preparedPanels.choices);
  const panelOwner = activeTraceTab ?? activeTrace;
  const [previousPanelOwner, setPreviousPanelOwner] = useState(panelOwner);
  // Each file opens with all its panels available.
  if (panelOwner !== previousPanelOwner) {
    setPreviousPanelOwner(panelOwner);
    setHiddenRepresentationIds(new Set());
  }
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
      if (targetTabKey !== undefined) {
        reopenTraceTab(targetTabKey);
      }
    },
    [selectFragment, graphIndices, traceTabs, reopenTraceTab],
  );

  const visibleChoices = useMemo(
    () => tabChoices.filter(({ value }) => !hiddenRepresentationIds.has(value)),
    [tabChoices, hiddenRepresentationIds],
  );
  const hiddenRepresentations = tabChoices
    .filter(({ value }) => hiddenRepresentationIds.has(value))
    .map(({ representation }) => representation);

  return (
    <main className="compiler-explorer">
      {!props.mappingWorkbench && !activeTraceTab?.optimizationSourceFile && (
        <FragmentSelectionStatus
          selectedFragmentId={fragmentSelection.selectedFragmentId}
          labelByFragmentId={labelByFragmentId}
        />
      )}
      <ExplorerHeader
        isMappingEditorOpen={Boolean(props.mappingWorkbench)}
        fileActions={props.fileActions}
        compilationStatus={props.compilationStatus}
        isBusy={Boolean(props.loadingMessage)}
        exampleChoices={props.exampleChoices}
        selectedExampleId={props.selectedExampleId}
        onSelectExample={props.onSelectExample}
      />
      {props.loadingMessage ? (
        <div className="compiler-explorer__loading" aria-busy="true" aria-label="Workspace">
          <Throbber />
          <span role="status">{props.loadingMessage}</span>
        </div>
      ) : (
        <>
          {/* Keep trace views mounted so their state survives the mapping editor. */}
          <div
            className="compiler-explorer__trace-content"
            hidden={Boolean(props.mappingWorkbench)}
          >
            <TraceTabBar
              tabs={openTraceTabs}
              activeTabKey={activeTraceTab?.key}
              tabIdPrefix={fileTabId}
              panelId={workbenchId}
              closedTabs={closedTraceTabs}
              hiddenRepresentations={hiddenRepresentations}
              onSelectTraceTab={selectTraceTab}
              onReopenTraceTab={reopenTraceTab}
              onCloseTraceTab={(tabKey) => closeTraceTab(tabKey)?.key}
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
              {mountedTrace === activeTrace && (
                <>
                  <div
                    className="compiler-explorer__workbench"
                    hidden={Boolean(activeTraceTab?.optimizationSourceFile)}
                  >
                    <RepresentationPanels
                      label="Compiler Pipeline Workbench"
                      choices={visibleChoices}
                      preparedChoices={preparedPanels.choices}
                    >
                      {({ representation }, hidden) => (
                        <RepresentationPanel
                          key={representation.id}
                          onHideRepresentation={handleToggleRepresentationVisibility}
                          hidden={hidden}
                          representation={representation}
                          fragmentById={graphIndices.fragmentById}
                          labelByFragmentId={labelByFragmentId}
                          childrenByFragmentId={graphIndices.childrenByFragmentId}
                          parentByFragmentId={graphIndices.parentByFragmentId}
                          fragmentDepths={fragmentDepths}
                          sourceFileFragments={
                            representation.sources.length > 1
                              ? sourceTab?.ownedFragmentIds
                              : undefined
                          }
                          sourceFileDecorations={sourceTab?.textDecorations.get(representation.id)}
                          selectedRelatedFragments={
                            hidden ? NO_RELATED_FRAGMENTS : relatedFragments
                          }
                          previewDirectFragmentIds={
                            hidden ? NO_FRAGMENTS : previewRelatedFragments.directFragmentIds
                          }
                          previewContextualFragmentIds={
                            hidden ? NO_FRAGMENTS : previewRelatedFragments.contextualFragmentIds
                          }
                          keyboardPreviewFragmentId={
                            hidden ? null : fragmentSelection.keyboardTargetFor(representation.id)
                          }
                          hoveredFragmentId={hidden ? null : fragmentSelection.hoveredFragmentId}
                          originRepresentationId={
                            hidden ? null : fragmentSelection.originRepresentationId
                          }
                          onFragmentClick={handleFragmentClick}
                          onFragmentHover={fragmentSelection.onFragmentHover}
                          onFragmentKeyboardPreview={fragmentSelection.onFragmentKeyboardPreview}
                        />
                      )}
                    </RepresentationPanels>
                  </div>
                  {traceTabs.map(
                    (tab) =>
                      tab.optimizationSourceFile !== undefined && (
                        <OptimizationComparisonView
                          key={tab.key}
                          trace={activeTrace}
                          sourceFile={tab.optimizationSourceFile}
                          graphIndices={graphIndices}
                          labelByFragmentId={labelByFragmentId}
                          hidden={tab !== activeTraceTab}
                        />
                      ),
                  )}
                </>
              )}
            </div>
          </div>
          {props.mappingWorkbench}
        </>
      )}
      {!props.mappingWorkbench && (
        <ExplorerFooter showOptimizationChanges={Boolean(activeTraceTab?.optimizationSourceFile)} />
      )}
    </main>
  );
}
