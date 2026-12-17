import type { ReactNode } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import { useTraceTabs } from "../../hooks/useTraceTabs";
import type { ExampleSelectionOptions } from "../molecules/ExampleSelection";
import { Throbber } from "../atoms/Throbber";
import { ExplorerHeader } from "../organisms/ExplorerHeader";
import { ExplorerFooter } from "../organisms/ExplorerFooter";
import { TraceWorkbench } from "../organisms/trace/TraceWorkbench";
import "./CompilerExplorerPage.css";

interface CompilerExplorerPageProps {
  readonly trace: CompilationTrace;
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
  const tabs = useTraceTabs(props.loadingMessage ? EMPTY_TRACE : props.trace);
  const isMappingEditorOpen = Boolean(props.mappingWorkbench);
  const isOptimizationView = Boolean(tabs.activeTraceTab?.optimizationSourceFile);

  return (
    <main className="compiler-explorer">
      <ExplorerHeader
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
        <>
          <TraceWorkbench
            trace={props.trace}
            tabs={tabs}
            hidden={isMappingEditorOpen}
            isCompiling={props.isCompiling}
          />
          {props.mappingWorkbench}
        </>
      )}
      {!isMappingEditorOpen && <ExplorerFooter showOptimizationChanges={isOptimizationView} />}
    </main>
  );
}
