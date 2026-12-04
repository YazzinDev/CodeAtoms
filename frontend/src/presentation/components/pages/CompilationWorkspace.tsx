import { downloadMappingDrafts } from "../../../infrastructure/serialization/downloadMappingDrafts";
import { useRef, useState } from "react";
import { useVmHackMappings } from "../../hooks/useVmHackMappings";
import { MappingConfirmationDialog } from "../organisms/MappingConfirmationDialog";
import { MappingWorkbench } from "../organisms/MappingWorkbench";
import { useCompilationProject } from "../../hooks/useCompilationProject";
import { CompilationControls } from "../organisms/CompilationControls";
import { CompilationStatus } from "../molecules/CompilationStatus";
import { Button } from "../atoms/Button";
import { ProjectDiagnosticsDialog } from "../organisms/ProjectDiagnosticsDialog";
import { CompilerExplorerPage } from "./CompilerExplorerPage";
import type { WorkspaceRepository } from "../../../application/ports/WorkspaceRepository";

type CompilationDialogAction = "openMappings";

const dialogActionByDiagnosticCode: ReadonlyMap<string, CompilationDialogAction> = new Map([
  ["INVALID_VM_HACK_MAPPING", "openMappings"],
  ["INCOMPLETE_VM_HACK_MAPPINGS", "openMappings"],
]);

/**
 * Connects source compilation and workspace restoration to the explorer.
 * Keeps compilation controls, status and errors separate from the trace display.
 */
export function CompilationWorkspace({ repository }: { readonly repository: WorkspaceRepository }) {
  const [showMappings, setShowMappings] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const mappingBackButtonRef = useRef<HTMLButtonElement>(null);
  const mappingSettings = useVmHackMappings();
  const project = useCompilationProject(repository, mappingSettings.vmHackMappings);
  const diagnosticDialogAction = [...project.diagnostics, ...project.warnings]
    .map(({ code }) => dialogActionByDiagnosticCode.get(code))
    .find((action) => action !== undefined);

  function openMappings(): void {
    setShowMappings(true);
  }

  function openMappingsFromDiagnostics(): void {
    project.dismissCompilationMessages();
    openMappings();
    // Focus the editor after the modal releases the page.
    requestAnimationFrame(() => mappingBackButtonRef.current?.focus());
  }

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
              backButtonRef={mappingBackButtonRef}
              onClose={() => setShowMappings(false)}
            />
          ) : undefined
        }
        loadingMessage={project.isRestoring ? "Restoring workspace…" : undefined}
        onDisplayTrace={project.displayTrace}
        fileActions={
          <CompilationControls
            isRestoring={project.isRestoring}
            onShowMappings={openMappings}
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
      />
      <ProjectDiagnosticsDialog
        errorMessage={project.errorMessage}
        diagnostics={project.diagnostics}
        warnings={project.warnings}
        secondaryAction={
          diagnosticDialogAction === "openMappings" ? (
            <Button onClick={openMappingsFromDiagnostics}>Open mappings</Button>
          ) : undefined
        }
        onDismiss={project.dismissCompilationMessages}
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
