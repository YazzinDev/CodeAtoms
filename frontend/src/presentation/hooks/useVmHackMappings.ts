import { useCallback, useMemo, useRef, useState } from "react";
import type {
  MappingDrafts,
  MappingDraftsWithApproval,
} from "../../application/model/MappingDraft";
import type { MappingDraftRepository } from "../../application/ports/MappingDraftRepository";
import {
  applyMappingValidation,
  mergeMappingDrafts,
  selectMappings,
} from "../../application/services/MappingDraftService";

/** Keeps mapping drafts and their approvals independent from the selected source project. */
export function useVmHackMappings(repository: MappingDraftRepository) {
  const [drafts, setDrafts] = useState(() => repository.load());
  const mappingDraftsRef = useRef(drafts);
  const [storageError, setStorageError] = useState(false);

  const showDrafts = useCallback((nextDrafts: MappingDraftsWithApproval) => {
    mappingDraftsRef.current = nextDrafts;
    setDrafts(nextDrafts);
  }, []);

  const saveDrafts = useCallback(
    (nextDrafts: MappingDraftsWithApproval): boolean => {
      try {
        repository.save(nextDrafts);
        setStorageError(false);
        return true;
      } catch {
        setStorageError(true);
        return false;
      }
    },
    [repository],
  );

  // Keep edits and validation results usable in this session if browser storage fails.
  const setMappingDraft = useCallback(
    (vmPattern: string, hackText: string): void => {
      const edited = mergeMappingDrafts(mappingDraftsRef.current, { [vmPattern]: hackText });
      showDrafts(edited);
      saveDrafts(edited);
    },
    [showDrafts, saveDrafts],
  );

  const recordMappingValidation = useCallback(
    (vmPattern: string, testedHackText: string, passed: boolean): void => {
      const current = mappingDraftsRef.current;
      const validated = applyMappingValidation(current, vmPattern, testedHackText, passed);
      if (validated !== current) {
        showDrafts(validated);
        saveDrafts(validated);
      }
    },
    [showDrafts, saveDrafts],
  );

  const importMappingDrafts = useCallback(
    (importedDrafts: MappingDrafts): boolean => {
      const current = mappingDraftsRef.current;
      const merged = mergeMappingDrafts(current, importedDrafts);
      // A matching import has nothing to save.
      if (merged === current) {
        return true;
      }

      // Save the merged drafts before showing the imported changes.
      if (!saveDrafts(merged)) {
        return false;
      }
      showDrafts(merged);
      return true;
    },
    [saveDrafts, showDrafts],
  );

  const clearMappingDrafts = useCallback((): boolean => {
    // Keep the drafts visible if removing them from the browser fails.
    try {
      repository.clear();
      showDrafts({});
      setStorageError(false);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }, [repository, showDrafts]);

  const mappings = useMemo(() => selectMappings(drafts), [drafts]);
  return {
    ...mappings,
    setMappingDraft,
    recordMappingValidation,
    importMappingDrafts,
    clearMappingDrafts,
    storageError,
  };
}
