import { compilerClient } from "../../../src/infrastructure/CompilationClient";
import { exampleRepository } from "../../../src/infrastructure/examples/compilationExamples";
import { mappingValidator } from "../../../src/infrastructure/VmHackMappingValidationClient";
import { mappingFileService } from "../../../src/infrastructure/serialization/BrowserMappingFileService";
import { LocalStorageMappingDraftRepository } from "../../../src/infrastructure/persistence/LocalStorageMappingDraftRepository";

/** Real adapters for workspace tests that exercise browser storage and compiler requests. */
export const workspaceAdapters = {
  compiler: compilerClient,
  exampleRepository,
  mappingValidator,
  mappingFileService,
  mappingDraftRepository: new LocalStorageMappingDraftRepository(),
};
