import { useCompilationProject } from "../../hooks/useCompilationProject";
import { OptimizationSettingsDropdown } from "../molecules/OptimizationSettingsDropdown";
import { FilePickerButton } from "../molecules/FilePickerButton";
import { CompilationStatus } from "../molecules/CompilationStatus";
import { ProjectDiagnostics } from "../molecules/ProjectDiagnostics";
import { CompilerExplorerPage } from "./CompilerExplorerPage";

/** Files are compiled on opening. The workbench itself only displays completed traces. */
export function CompilationWorkspace() {
  const project = useCompilationProject();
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
            hasUnappliedOptimizationRules={project.hasUnappliedOptimizationRules}
            onApplyOptimizationRules={project.applyOptimizationRules}
          />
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
