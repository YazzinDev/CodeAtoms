import { useCompilationProject } from "../../hooks/useCompilationProject";
import { CompilationControls } from "../organisms/CompilationControls";
import { CompilationStatus } from "../molecules/CompilationStatus";
import { ProjectDiagnostics } from "../molecules/ProjectDiagnostics";
import { CompilerExplorerPage } from "./CompilerExplorerPage";
import type { WorkspaceRepository } from "../../../application/ports/WorkspaceRepository";

/**
 * Connects source compilation and workspace restoration to the explorer.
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
          selectedCompiler={project.selectedCompiler}
          selectedOptimizationRules={project.selectedOptimizationRules}
          onSelectOptimizationRules={project.setSelectedOptimizationRules}
          canApplyOptimizationRules={project.canApplyOptimizationRules}
          isBusy={project.busyMessage !== null}
          onSelectCompiler={project.selectCompiler}
          onCompileFiles={project.compileFiles}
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
