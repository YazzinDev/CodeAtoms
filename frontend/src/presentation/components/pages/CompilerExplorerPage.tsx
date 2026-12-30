import { useRef, type CSSProperties, type ReactNode } from "react";
import type { ExplorerSettingsRepository } from "../../../application/ports/ExplorerSettingsRepository";
import { ExplorerSettingsContext, useExplorerSettings } from "../../hooks/useExplorerSettings";
import { ExplorerSettingsDialog, SETTINGS_TITLE } from "../organisms/ExplorerSettingsDialog";
import { DropdownItem } from "../atoms/DropdownItem";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import { useTraceTabs } from "../../hooks/useTraceTabs";
import type { ExampleSelectionOptions } from "../molecules/ExampleSelection";
import { Throbber } from "../atoms/Throbber";
import { ExplorerHeader } from "../organisms/ExplorerHeader";
import { ExplorerFooter } from "../organisms/ExplorerFooter";
import { TraceWorkbench } from "../organisms/trace/TraceWorkbench";
import "./CompilerExplorerPage.css";

interface CompilerExplorerPageProps {
  readonly settingsRepository?: ExplorerSettingsRepository;
  readonly trace: CompilationTrace | null;
  readonly isCompiling?: boolean;
  readonly loadingMessage?: string;
  readonly mappingWorkbench?: ReactNode;
  readonly fileActions?: ReactNode;
  readonly compilationStatus?: ReactNode;
  readonly exampleSelection?: ExampleSelectionOptions;
}

const EMPTY_TRACE: CompilationTrace = { representations: [], relations: [], optimizationSteps: [] };

/** Coordinates the header, active workspace and legend for the current trace tab. */
export function CompilerExplorerPage(props: CompilerExplorerPageProps) {
  const { settings, updateSettings } = useExplorerSettings(props.settingsRepository);
  const fontScale = settings.fontSizePercent / 100;
  const settingsDialog = useRef<HTMLDialogElement>(null);
  const settingsButton = (
    <DropdownItem
      className="explorer-settings-button"
      aria-haspopup="dialog"
      onClick={() => settingsDialog.current?.showModal()}
    >
      {SETTINGS_TITLE}
    </DropdownItem>
  );
  const tabs = useTraceTabs(props.loadingMessage ? EMPTY_TRACE : (props.trace ?? EMPTY_TRACE));
  const isMappingEditorOpen = Boolean(props.mappingWorkbench);
  const isOptimizationView = Boolean(tabs.activeTraceTab?.optimizationSourceFile);

  return (
    <main
      className="compiler-explorer"
      style={
        { "--code-font-scale": fontScale, "--tree-icon-width": `${fontScale}rem` } as CSSProperties
      }
    >
      <ExplorerHeader
        settingsButton={settingsButton}
        isMappingEditorOpen={isMappingEditorOpen}
        fileActions={props.fileActions}
        exampleSelection={props.exampleSelection}
        compilationStatus={props.compilationStatus}
      />
      {props.loadingMessage ? (
        <div className="compiler-explorer__loading" aria-busy="true" aria-label="Workspace">
          <Throbber />
          <span role="status">{props.loadingMessage}</span>
        </div>
      ) : (
        <ExplorerSettingsContext value={settings}>
          {props.trace && (
            <TraceWorkbench
              trace={props.trace}
              tabs={tabs}
              hidden={isMappingEditorOpen}
              isCompiling={props.isCompiling}
            />
          )}
          {!props.trace && !isMappingEditorOpen && (
            <div className="compiler-explorer__loading">
              Choose an example or open a source file.
            </div>
          )}
          {props.mappingWorkbench}
        </ExplorerSettingsContext>
      )}
      <ExplorerFooter
        showLegend={!isMappingEditorOpen}
        showOptimizationChanges={isOptimizationView}
        settingsButton={settingsButton}
      />
      <ExplorerSettingsDialog
        dialogRef={settingsDialog}
        settings={settings}
        onChange={updateSettings}
      />
    </main>
  );
}
