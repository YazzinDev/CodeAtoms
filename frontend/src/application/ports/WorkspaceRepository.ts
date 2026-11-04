import type { SavedWorkspace } from "../model/SavedWorkspace";

export interface WorkspaceRestoreResult {
  readonly workspace: SavedWorkspace | null;
}

/** Stores project state without exposing browser database details to the application. */
export interface WorkspaceRepository {
  loadWorkspace(): Promise<WorkspaceRestoreResult>;
  saveWorkspace(workspace: SavedWorkspace): Promise<void>;
}
