import { useCallback, useRef, useState } from "react";
import { VM_HACK_PATTERNS, type VmHackMapping } from "../../application/model/VmHackMapping";
import type { MappingDrafts } from "../../infrastructure/serialization/VmHackMappingFile";

const STORAGE_KEY = "compiler-explorer.vm-hack-mappings";

interface StoredMappingDraft {
  readonly hackText: string;
  readonly approvedHackText: string | null;
}
type StoredMappingDrafts = Readonly<Record<string, StoredMappingDraft>>;

/** Restores saved mapping drafts and their matching approval information. */
function readStoredMappingDrafts(): StoredMappingDrafts {
  try {
    const savedDrafts: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    // Saved drafts must be an object with VM patterns as keys.
    if (typeof savedDrafts !== "object" || savedDrafts === null || Array.isArray(savedDrafts)) {
      return {};
    }
    const restoredDrafts: Record<string, StoredMappingDraft> = {};
    for (const [vmPattern, savedDraft] of Object.entries(savedDrafts)) {
      // The editor cannot display drafts for unknown VM commands.
      if (!VM_HACK_PATTERNS.includes(vmPattern)) {
        continue;
      }
      // A draft stored as plain text has no saved approval.
      if (typeof savedDraft === "string") {
        restoredDrafts[vmPattern] = { hackText: savedDraft, approvedHackText: null };
      } else if (
        typeof savedDraft === "object" &&
        savedDraft !== null &&
        typeof savedDraft.hackText === "string"
      ) {
        const approvedHackText =
          typeof savedDraft.approvedHackText === "string" &&
          savedDraft.approvedHackText === savedDraft.hackText
            ? savedDraft.approvedHackText
            : null;
        restoredDrafts[vmPattern] = { hackText: savedDraft.hackText, approvedHackText };
      }
    }
    return restoredDrafts;
  } catch {
    return {};
  }
}

/** Keeps mapping drafts and their approvals independent from the selected source project. */
export function useVmHackMappings() {
  const [storedMappingDrafts, setStoredMappingDrafts] =
    useState<StoredMappingDrafts>(readStoredMappingDrafts);
  const mappingDraftsRef = useRef(storedMappingDrafts);
  const [storageError, setStorageError] = useState(false);
  const saveMappingDrafts = useCallback((mappingDraftsToSave: StoredMappingDrafts): void => {
    mappingDraftsRef.current = mappingDraftsToSave;
    setStoredMappingDrafts(mappingDraftsToSave);

    // Keep edits and validation results usable in this session if browser storage fails.
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mappingDraftsToSave));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, []);
  const setMappingDraft = useCallback(
    (vmPattern: string, hackText: string): void => {
      // Changing the Hack text removes its previous approval.
      const existingDraft = mappingDraftsRef.current[vmPattern];
      const approvedHackText =
        existingDraft?.hackText === hackText ? existingDraft.approvedHackText : null;
      saveMappingDrafts({
        ...mappingDraftsRef.current,
        [vmPattern]: { hackText, approvedHackText },
      });
    },
    [saveMappingDrafts],
  );
  const recordMappingValidation = useCallback(
    (vmPattern: string, testedHackText: string, passed: boolean): void => {
      const savedDraft = mappingDraftsRef.current[vmPattern];
      const approvedHackText = passed ? testedHackText : null;
      // A validation response applies only to the exact draft submitted for testing.
      if (
        savedDraft?.hackText !== testedHackText ||
        savedDraft.approvedHackText === approvedHackText
      ) {
        return;
      }
      saveMappingDrafts({
        ...mappingDraftsRef.current,
        [vmPattern]: { hackText: testedHackText, approvedHackText },
      });
    },
    [saveMappingDrafts],
  );
  const importMappingDrafts = useCallback((importedDrafts: MappingDrafts): boolean => {
    // Approval belongs to the exact Hack text. Keep saved drafts when that text matches.
    const changedDrafts = Object.entries(importedDrafts).filter(
      ([vmPattern, hackText]) => mappingDraftsRef.current[vmPattern]?.hackText !== hackText,
    );
    // A matching import has nothing to save.
    if (changedDrafts.length === 0) {
      return true;
    }
    const mergedDrafts = {
      ...mappingDraftsRef.current,
      ...Object.fromEntries(
        changedDrafts.map(([vmPattern, hackText]) => [
          vmPattern,
          { hackText, approvedHackText: null },
        ]),
      ),
    };

    // Save the merged drafts before showing the imported changes.
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedDrafts));
      mappingDraftsRef.current = mergedDrafts;
      setStoredMappingDrafts(mergedDrafts);
      setStorageError(false);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }, []);
  const clearMappingDrafts = useCallback((): boolean => {
    // Keep the drafts visible if removing them from the browser fails.
    try {
      localStorage.removeItem(STORAGE_KEY);
      mappingDraftsRef.current = {};
      setStoredMappingDrafts({});
      setStorageError(false);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }, []);

  // Keep all saved text available to the editor, including untested drafts.
  const mappingDrafts: MappingDrafts = Object.fromEntries(
    Object.entries(storedMappingDrafts).map(([vmPattern, storedDraft]) => [
      vmPattern,
      storedDraft.hackText,
    ]),
  );
  const approvedVmPatterns = new Set(
    VM_HACK_PATTERNS.filter((vmPattern) => {
      const storedDraft = storedMappingDrafts[vmPattern];
      return (
        storedDraft !== undefined &&
        storedDraft.hackText.trim() !== "" &&
        storedDraft.hackText === storedDraft.approvedHackText
      );
    }),
  );
  const vmHackMappings: readonly VmHackMapping[] = VM_HACK_PATTERNS.flatMap((vmPattern) => {
    // Send a mapping only if its current text matches its approved text.
    if (!approvedVmPatterns.has(vmPattern)) {
      return [];
    }
    return [{ vm: vmPattern, hack: storedMappingDrafts[vmPattern].hackText.split(/\r?\n/) }];
  });
  return {
    mappingDrafts,
    approvedVmPatterns,
    setMappingDraft,
    recordMappingValidation,
    importMappingDrafts,
    clearMappingDrafts,
    vmHackMappings,
    storageError,
  };
}
