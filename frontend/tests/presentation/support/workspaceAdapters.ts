import { compilerClient } from "../../../src/infrastructure/CompilationClient";
import { exampleRepository } from "../../../src/infrastructure/examples/compilationExamples";
import { mappingValidator } from "../../../src/infrastructure/VmHackMappingValidationClient";
import { mappingFileService } from "../../../src/infrastructure/serialization/BrowserMappingFileService";
import type { MappingDraftsWithApproval } from "../../../src/application/model/MappingDraft";

let savedDrafts: MappingDraftsWithApproval = {};

/** Workspace adapters with in-memory mapping drafts for presentation tests. */
export const workspaceAdapters = {
  compiler: compilerClient,
  exampleRepository,
  mappingValidator,
  mappingFileService,
  mappingDraftRepository: {
    async load() {
      return savedDrafts;
    },
    async save(drafts: MappingDraftsWithApproval) {
      savedDrafts = drafts;
    },
    async clear() {
      savedDrafts = {};
    },
  },
};
