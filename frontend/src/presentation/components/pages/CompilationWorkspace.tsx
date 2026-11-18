import { downloadMappingDrafts } from "../../../infrastructure/serialization/downloadMappingDrafts";
import { useState } from "react";
import { useVmHackMappings } from "../../hooks/useVmHackMappings";
import { MappingConfirmationDialog } from "../organisms/MappingConfirmationDialog";
import { MappingWorkbench } from "../organisms/MappingWorkbench";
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
  const [showMappings, setShowMappings] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const mappingSettings = useVmHackMappings();
  const project = useCompilationProject(repository, mappingSettings.vmHackMappings);
  function exportMappings(): void {
    downloadMappingDrafts(mappingSettings.mappingDrafts);
  }

  function confirmDeleteMappings(): void {
    // Keep the dialog open when browser storage cannot be cleared.
    if (mappingSettings.clearMappingDrafts()) {
      setShowDeleteDialog(false);
    }
  }

  return (
    <>
      <CompilerExplorerPage
        trace={project.trace}
        mappingWorkbench={
          showMappings ? (
            <MappingWorkbench
              mappingDrafts={mappingSettings.mappingDrafts}
              approvedVmPatterns={mappingSettings.approvedVmPatterns}
              onEditMapping={mappingSettings.setMappingDraft}
              onMappingValidated={mappingSettings.recordMappingValidation}
              onImportMappings={mappingSettings.importMappingDrafts}
              onRequestDeleteMappings={() => setShowDeleteDialog(true)}
              onExportMappings={exportMappings}
              storageError={mappingSettings.storageError}
              onClose={() => setShowMappings(false)}
            />
          ) : undefined
        }
        loadingMessage={project.isRestoring ? "Restoring workspace…" : undefined}
        onDisplayTrace={project.displayTrace}
        fileActions={
          <CompilationControls
            isRestoring={project.isRestoring}
            onShowMappings={() => setShowMappings(true)}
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
      {showDeleteDialog && (
        <MappingConfirmationDialog
          operation="delete"
          storageError={mappingSettings.storageError}
          onExportMappings={exportMappings}
          onConfirm={confirmDeleteMappings}
          onClose={() => setShowDeleteDialog(false)}
        />
      )}
    </>
  );
}
