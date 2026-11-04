import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { WorkspaceRepository } from "../../application/ports/WorkspaceRepository";
import type { SavedWorkspace } from "../../application/model/SavedWorkspace";

/** Restores the saved workspace before enabling automatic, ordered writes of project changes. */
export function useWorkspacePersistence(
  repository: WorkspaceRepository,
  workspace: SavedWorkspace,
  setWorkspace: Dispatch<SetStateAction<SavedWorkspace>>,
) {
  const [isRestoring, setIsRestoring] = useState(true);
  const [savingEnabled, setSavingEnabled] = useState(false);
  const lastSavedWorkspace = useRef(workspace);
  // Writes run in order so an older snapshot cannot overwrite a newer project state.
  const writeQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let disposed = false;
    void repository
      .loadWorkspace()
      .then(({ workspace: restoredWorkspace }) => {
        if (disposed) {
          return;
        }
        if (restoredWorkspace) {
          lastSavedWorkspace.current = restoredWorkspace;
          setWorkspace(restoredWorkspace);
        }
        setSavingEnabled(true);
        setIsRestoring(false);
      })
      .catch(() => {
        // A failed restore leaves saving disabled to preserve the existing browser records.
        if (!disposed) {
          setIsRestoring(false);
        }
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
      .then(() => repository.saveWorkspace(workspace))
      .then(() => {
        if (!disposed) {
          lastSavedWorkspace.current = workspace;
        }
      })
      .catch(() => {});
    return () => {
      disposed = true;
    };
  }, [repository, workspace, isRestoring, savingEnabled]);

  return { isRestoring };
}
