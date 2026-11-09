import { useCompilationProject } from "../../hooks/useCompilationProject";
import { CompilationControls } from "../organisms/CompilationControls";
import { CompilationStatus } from "../molecules/CompilationStatus";
import { ProjectDiagnostics } from "../molecules/ProjectDiagnostics";
import { CompilerExplorerPage } from "./CompilerExplorerPage";
import type { WorkspaceRepository } from "../../../application/ports/WorkspaceRepository";

/**
 * Connects JACK file compilation and workspace restoration to the explorer.
 * Keeps compilation controls, status and errors separate from the trace display.
 */
export function CompilationWorkspace({ repository }: { readonly repository: WorkspaceRepository }) {
  const project = useCompilationProject(repository);
  return (
    <CompilerExplorerPage
      trace={project.trace}
      loadingMessage={project.isRestoring ? "Restoring workspace…" : undefined}
      onDisplayTrace={project.displayTrace}
      fileActions={
        <CompilationControls
          isRestoring={project.isRestoring}
          selectedOptimizationRules={project.selectedOptimizationRules}
          onSelectOptimizationRules={project.setSelectedOptimizationRules}
          currentSourceCount={project.currentSourceCount}
          isBusy={project.busyMessage !== null}
          onCompileJackFiles={project.compileJackFiles}
          onApplyOptimizationRules={project.applyOptimizationRules}
        />
      }
      compilationStatus={
        project.busyMessage !== null ? (
          <CompilationStatus
            busyMessage={project.busyMessage}
            onCancelCompilation={project.cancelCompilation}
          />
        ) : undefined
      }
      notice={
        <ProjectDiagnostics
          errorMessage={project.errorMessage}
          diagnostics={project.diagnostics}
          warnings={project.warnings}
          onDismiss={project.dismissCompilationMessages}
        />
      }
    />
  );
}
