import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { MappingDraftRepository } from "../../application/ports/MappingDraftRepository";
import { selectMappings } from "../../application/services/MappingDraftRules";
import { MappingDraftService } from "../../application/services/MappingDraftService";

/** Connects the workspace and mapping editor to the same drafts and approvals. */
export function useVmHackMappings(repository: MappingDraftRepository) {
  const mappingDraftService = useMemo(() => new MappingDraftService(repository), [repository]);
  const { drafts, isRestoring, storageError } = useSyncExternalStore(
    mappingDraftService.subscribe,
    mappingDraftService.getState,
  );

  useEffect(() => {
    void mappingDraftService.restore();
  }, [mappingDraftService]);

  const mappings = useMemo(() => selectMappings(drafts), [drafts]);
  return {
    ...mappings,
    isRestoring,
    storageError,
    setMappingDraft: mappingDraftService.edit,
    recordMappingValidation: mappingDraftService.recordValidation,
    importMappingDrafts: mappingDraftService.importDrafts,
    clearMappingDrafts: mappingDraftService.clear,
  };
}
