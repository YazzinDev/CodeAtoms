import { downloadMappingDrafts } from "../../../infrastructure/serialization/downloadMappingDrafts";
import { useRef, useState } from "react";
import { useVmHackMappings } from "../../hooks/useVmHackMappings";
import { MappingConfirmationDialog } from "../organisms/MappingConfirmationDialog";
import { MappingWorkbench } from "../organisms/MappingWorkbench";
import { useCompilationProject } from "../../hooks/useCompilationProject";
import { CompilationControls } from "../organisms/CompilationControls";
import { CompilationStatus } from "../molecules/CompilationStatus";
import {
  ProjectDiagnosticsDialog,
  type ProjectDiagnosticsAction,
} from "../organisms/ProjectDiagnosticsDialog";
import { CompilerExplorerPage } from "./CompilerExplorerPage";
import type { WorkspaceRepository } from "../../../application/ports/WorkspaceRepository";

const diagnosticDialogActions = [
  {
    id: "openMappings",
    label: "Open mappings",
    codes: ["INVALID_VM_HACK_MAPPING", "INCOMPLETE_VM_HACK_MAPPINGS"],
  },
] as const;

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

  const actionHandlers = { openMappings: openMappingsFromDiagnostics };
  const reportedCodes = new Set(
    [...project.diagnostics, ...project.warnings].map(({ code }) => code),
  );
  const secondaryActions: readonly ProjectDiagnosticsAction[] = diagnosticDialogActions
    .filter(({ codes }) => codes.some((code) => reportedCodes.has(code)))
    .map(({ id, label }) => ({ id, label, onClick: actionHandlers[id] }));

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
        selectedExampleId={project.selectedExampleId}
        onSelectExample={(exampleId) => {
          setShowMappings(false);
          project.selectExample(exampleId);
        }}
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
            onApplyOptimizationRules={project.recompileSources}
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
        secondaryActions={secondaryActions}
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
