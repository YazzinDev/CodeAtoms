import { useCompilationProject } from "../../hooks/useCompilationProject";
import { OptimizationSettingsDropdown } from "../molecules/OptimizationSettingsDropdown";
import { FilePickerButton } from "../molecules/FilePickerButton";
import { CompilationStatus } from "../molecules/CompilationStatus";
import { ProjectDiagnostics } from "../molecules/ProjectDiagnostics";
import { CompilerExplorerPage } from "./CompilerExplorerPage";
import type { WorkspaceRepository } from "../../../application/ports/WorkspaceRepository";
import { Button } from "../atoms/Button";

/** Files are compiled on opening. The workbench itself only displays completed traces. */
export function CompilationWorkspace({ repository }: { readonly repository: WorkspaceRepository }) {
  const project = useCompilationProject(repository);
  if (project.isRestoring) {
    return <p role="status">Restoring saved project…</p>;
  }
  return (
    <CompilerExplorerPage
      trace={project.trace}
      onDisplayTrace={project.displayTrace}
      fileActions={
        <>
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
            isCompiling={project.busyMessage !== null}
            onApplyOptimizationRules={project.applyOptimizationRules}
          />
          <CompilationStatus
            busyMessage={project.busyMessage}
            onCancelCompilation={project.cancelCompilation}
          />
          <Button onClick={() => void project.clearSavedWorkspace()}>Clear saved data</Button>
        </>
      }
      notice={
        <>
          {project.storageMessage && <p role="status">{project.storageMessage}</p>}
          <ProjectDiagnostics
            errorMessage={project.errorMessage}
            diagnostics={project.diagnostics}
          />
        </>
      }
    />
  );
}
