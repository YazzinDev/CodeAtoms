import { useCompilationProject } from "../../hooks/useCompilationProject";
import { SourceFileActions } from "../molecules/SourceFileActions";
import { ProjectDiagnostics } from "../molecules/ProjectDiagnostics";
import { CompilerExplorerPage } from "./CompilerExplorerPage";

/** Files are compiled on opening. The workbench itself only displays completed traces. */
export function CompilationWorkspace() {
  const project = useCompilationProject();
  return (
    <CompilerExplorerPage
      trace={project.trace}
      onCancelCompilation={project.cancelCompilation}
      fileActions={
        <SourceFileActions
          busyMessage={project.busyMessage}
          onCompileJackFiles={project.compileJackFiles}
          onCancelCompilation={project.cancelCompilation}
        />
      }
      notice={
        <ProjectDiagnostics errorMessage={project.errorMessage} diagnostics={project.diagnostics} />
      }
    />
  );
}
