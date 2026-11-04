import { useCompilationProject } from "../../hooks/useCompilationProject";
import { OptimizationSettingsDropdown } from "../molecules/OptimizationSettingsDropdown";
import { FilePickerButton } from "../molecules/FilePickerButton";
import { CompilationStatus } from "../molecules/CompilationStatus";
import { ProjectDiagnostics } from "../molecules/ProjectDiagnostics";
import { CompilerExplorerPage } from "./CompilerExplorerPage";
import type { WorkspaceRepository } from "../../../application/ports/WorkspaceRepository";

/** Files are compiled on opening. The workbench itself only displays completed traces. */
export function CompilationWorkspace({ repository }: { readonly repository: WorkspaceRepository }) {
  const project = useCompilationProject(repository);
  return (
    <CompilerExplorerPage
      trace={project.trace}
      loadingMessage={project.isRestoring ? "Restoring workspace…" : undefined}
      onDisplayTrace={project.displayTrace}
      fileActions={
        <>
          <span className="compiler-explorer__project-actions" inert={project.isRestoring}>
            <FilePickerButton
              label="+ Open JACK files"
              inputLabel="Open JACK files"
              accept=".jack"
              multiple
              onFilesSelected={(sourceFiles) => void project.compileJackFiles(sourceFiles)}
            />
            <OptimizationSettingsDropdown
              selectedOptimizationRules={project.selectedOptimizationRules}
              onSelectOptimizationRules={project.setSelectedOptimizationRules}
              currentSourceCount={project.currentSourceCount}
              isBusy={project.busyMessage !== null}
              onApplyOptimizationRules={project.applyOptimizationRules}
            />
          </span>
          <CompilationStatus
            busyMessage={project.busyMessage}
            onCancelCompilation={project.cancelCompilation}
          />
        </>
      }
      notice={
        <ProjectDiagnostics errorMessage={project.errorMessage} diagnostics={project.diagnostics} />
      }
    />
  );
}
