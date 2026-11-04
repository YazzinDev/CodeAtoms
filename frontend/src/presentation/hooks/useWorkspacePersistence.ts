import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { WorkspaceRepository } from "../../application/ports/WorkspaceRepository";
import type { SavedWorkspace } from "../../application/model/SavedWorkspace";

/** Restores before saving and keeps storage failures separate from compilation diagnostics. */
export function useWorkspacePersistence(
  repository: WorkspaceRepository,
  workspace: SavedWorkspace,
  setWorkspace: Dispatch<SetStateAction<SavedWorkspace>>,
) {
  const [isRestoring, setIsRestoring] = useState(true);
  const [storageMessage, setStorageMessage] = useState<string | null>(null);
  const [savingEnabled, setSavingEnabled] = useState(false);
  const lastSavedWorkspace = useRef(workspace);
  // Saves and clearing run in order so an unfinished save cannot restore cleared records.
  const writeQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let disposed = false;
    void repository
      .loadWorkspace()
      .then(({ workspace: restoredWorkspace, warning }) => {
        if (disposed) {
          return;
        }
        if (restoredWorkspace) {
          lastSavedWorkspace.current = restoredWorkspace;
          setWorkspace(restoredWorkspace);
        }
        setStorageMessage(warning);
        setSavingEnabled(true);
        setIsRestoring(false);
      })
      .catch((storageError: unknown) => {
        if (disposed) {
          return;
        }
        setStorageMessage(
          `Could not restore browser data. Automatic saving is paused. ${storageError instanceof Error ? storageError.message : "Reload to retry."}`,
        );
        setIsRestoring(false);
      });
    return () => {
      disposed = true;
    };
  }, [repository, setWorkspace]);

  useEffect(() => {
    // Initial and restored snapshots must not overwrite storage before the user changes them.
    if (!savingEnabled || isRestoring || workspace === lastSavedWorkspace.current) {
      return;
    }
    let disposed = false;
    writeQueue.current = writeQueue.current
      .catch(() => {})
      .then(() => repository.saveWorkspace(workspace));
    void writeQueue.current
      .then(() => {
        if (disposed) {
          return;
        }
        lastSavedWorkspace.current = workspace;
        setStorageMessage(null);
      })
      .catch(() => {
        if (disposed) {
          return;
        }
        setStorageMessage(
          "Changes could not be saved in this browser. Keep this tab open or retain your source files.",
        );
      });
    return () => {
      disposed = true;
    };
  }, [repository, workspace, isRestoring, savingEnabled]);

  /** Clears stored data after pending writes without changing the currently displayed project. */
  const clearSavedWorkspace = useCallback(async (): Promise<void> => {
    writeQueue.current = writeQueue.current.catch(() => {}).then(() => repository.clearWorkspace());
    try {
      await writeQueue.current;
      lastSavedWorkspace.current = workspace;
      setStorageMessage("Saved browser data cleared. Further project changes will be saved again.");
      setSavingEnabled(true);
    } catch {
      setStorageMessage("Saved browser data could not be cleared.");
    }
  }, [repository, workspace]);

  return { isRestoring, storageMessage, clearSavedWorkspace };
}
