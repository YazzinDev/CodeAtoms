import type { Compiler } from "../../../application/ports/Compiler";
import type { ExampleRepository } from "../../../application/ports/ExampleRepository";
import type { MappingDraftRepository } from "../../../application/ports/MappingDraftRepository";
import type { MappingFileService } from "../../../application/ports/MappingFileService";
import type { MappingValidator } from "../../../application/ports/MappingValidator";
import { TARGET_COMPILERS } from "../../../application/model/TargetCompiler";
import { useMemo, useRef, useState } from "react";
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

interface CompilationWorkspaceProps {
  readonly repository: WorkspaceRepository;
  readonly compiler: Compiler;
  readonly exampleRepository: ExampleRepository;
  readonly mappingDraftRepository: MappingDraftRepository;
  readonly mappingFileService: MappingFileService;
  readonly mappingValidator: MappingValidator;
}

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
export function CompilationWorkspace({
  repository,
  compiler,
  exampleRepository,
  mappingDraftRepository,
  mappingFileService,
  mappingValidator,
}: CompilationWorkspaceProps) {
  const [showMappings, setShowMappings] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const mappingBackButtonRef = useRef<HTMLButtonElement>(null);
  const mappings = useVmHackMappings(mappingDraftRepository);
  const project = useCompilationProject(
    repository,
    compiler,
    exampleRepository,
    mappings.vmHackMappings,
  );
  const isRestoring = project.isRestoring || mappings.isRestoring;
  const exampleChoices = useMemo(
    () =>
      exampleRepository.examples.map((example) => ({
        value: example.id,
        label: example.label,
        group: TARGET_COMPILERS[example.compiler].displayName,
      })),
    [exampleRepository],
  );

  function openMappings(): void {
    setShowMappings(true);
    // Wait for the editor to mount and any diagnostics dialog to release focus.
    requestAnimationFrame(() => mappingBackButtonRef.current?.focus());
  }

  function openMappingsFromDiagnostics(): void {
    project.dismissCompilationMessages();
    openMappings();
  }

  function exportMappings(): void {
    mappingFileService.download(mappings.mappingDrafts);
  }

  async function confirmDeleteMappings(): Promise<void> {
    // Keep the dialog open when browser storage cannot be cleared.
    if (await mappings.clearMappingDrafts()) {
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
        exampleChoices={exampleChoices}
        mappingWorkbench={
          showMappings ? (
            <MappingWorkbench
              mappingValidator={mappingValidator}
              parseMappingDrafts={(text) => mappingFileService.parse(text)}
              mappingDrafts={mappings.mappingDrafts}
              approvedVmPatterns={mappings.approvedVmPatterns}
              onEditMapping={mappings.setMappingDraft}
              onMappingValidated={mappings.recordMappingValidation}
              onImportMappings={mappings.importMappingDrafts}
              onRequestDeleteMappings={() => setShowDeleteDialog(true)}
              onExportMappings={exportMappings}
              storageError={mappings.storageError}
              backButtonRef={mappingBackButtonRef}
              onClose={() => setShowMappings(false)}
            />
          ) : undefined
        }
        loadingMessage={isRestoring ? "Restoring workspace…" : undefined}
        selectedExampleId={project.selectedExampleId}
        onSelectExample={(exampleId) => {
          setShowMappings(false);
          project.selectExample(exampleId);
        }}
        fileActions={
          <CompilationControls
            isRestoring={isRestoring}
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
          storageError={mappings.storageError}
          onExportMappings={exportMappings}
          onConfirm={confirmDeleteMappings}
          onClose={() => setShowDeleteDialog(false)}
        />
      )}
    </>
  );
}
