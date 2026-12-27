import type { ExplorerSettingsRepository } from "../../../application/ports/ExplorerSettingsRepository";
import type { Compiler } from "../../../application/ports/Compiler";
import type { ExampleRepository } from "../../../application/ports/ExampleRepository";
import type { MappingDraftRepository } from "../../../application/ports/MappingDraftRepository";
import type { MappingFileService } from "../../../application/ports/MappingFileService";
import type { MappingValidator } from "../../../application/ports/MappingValidator";
import type { WorkspaceRepository } from "../../../application/ports/WorkspaceRepository";
import { useState } from "react";
import { useCompilationProject } from "../../hooks/useCompilationProject";
import { useVmHackMappings } from "../../hooks/useVmHackMappings";
import { CompilationStatus } from "../molecules/CompilationStatus";
import { CompilationControls } from "../organisms/CompilationControls";
import { MappingWorkbench } from "../organisms/MappingWorkbench";
import { ProjectDiagnosticsDialog } from "../organisms/ProjectDiagnosticsDialog";
import { CompilerExplorerPage } from "./CompilerExplorerPage";

interface CompilationWorkspaceProps {
  readonly settingsRepository: ExplorerSettingsRepository;
  readonly repository: WorkspaceRepository;
  readonly compiler: Compiler;
  readonly exampleRepository: ExampleRepository;
  readonly mappingDraftRepository: MappingDraftRepository;
  readonly mappingFileService: MappingFileService;
  readonly mappingValidator: MappingValidator;
}

/**
 * Connects source compilation and workspace restoration to the explorer.
 * Keeps compilation controls, status and errors separate from the trace display.
 */
export function CompilationWorkspace({
  repository,
  settingsRepository,
  compiler,
  exampleRepository,
  mappingDraftRepository,
  mappingFileService,
  mappingValidator,
}: CompilationWorkspaceProps) {
  const [showMappings, setShowMappings] = useState(false);
  const mappings = useVmHackMappings(mappingDraftRepository);
  const project = useCompilationProject(
    repository,
    compiler,
    exampleRepository,
    mappings.vmHackMappings,
  );
  const isRestoring = project.isRestoring || mappings.isRestoring;

  function openMappings(): void {
    setShowMappings(true);
  }

  function selectExample(exampleId: string): void {
    setShowMappings(false);
    project.selectExample(exampleId);
  }

  return (
    <>
      <CompilerExplorerPage
        trace={project.trace}
        settingsRepository={settingsRepository}
        isCompiling={project.controls.isBusy}
        loadingMessage={isRestoring ? "Restoring workspace…" : undefined}
        mappingWorkbench={
          showMappings && (
            <MappingWorkbench
              {...mappings.editor}
              mappingValidator={mappingValidator}
              mappingFileService={mappingFileService}
              onClose={() => setShowMappings(false)}
            />
          )
        }
        exampleSelection={{
          examples: exampleRepository.examples,
          selectedExampleId: project.selectedExampleId,
          disabled: isRestoring,
          onSelectExample: selectExample,
        }}
        fileActions={
          <CompilationControls
            {...project.controls}
            isRestoring={isRestoring}
            onShowMappings={openMappings}
          />
        }
        compilationStatus={<CompilationStatus {...project.status} />}
      />
      <ProjectDiagnosticsDialog {...project.messages} onOpenMappings={openMappings} />
    </>
  );
}
