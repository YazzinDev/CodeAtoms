import type {
  WorkspaceRepository,
  WorkspaceRestoreResult,
} from "../../application/ports/WorkspaceRepository";
import type { SavedWorkspace } from "../../application/model/SavedWorkspace";
import { WorkspaceDbMapper } from "./mapper/WorkspaceDbMapper";
import { openWorkspaceDatabase } from "./workspaceDatabase";

/** Keeps the project and its trace in one transaction so interrupted writes cannot mix snapshots. */
export class IndexedDbWorkspaceRepository implements WorkspaceRepository {
  private connection: ReturnType<typeof openWorkspaceDatabase> | null = null;
  private pendingLoad: Promise<WorkspaceRestoreResult> | null = null;

  /** Opens the database on first use so repository operations can report connection failures. */
  private get database(): ReturnType<typeof openWorkspaceDatabase> {
    return (this.connection ??= openWorkspaceDatabase());
  }

  /** Loads and validates the saved workspace. Calls made while loading wait for the same result. */
  loadWorkspace(): Promise<WorkspaceRestoreResult> {
    this.pendingLoad ??= this.readWorkspace().finally(() => {
      this.pendingLoad = null;
    });
    return this.pendingLoad;
  }

  /** Loads both records from the same database snapshot before validating their contents. */
  private async readWorkspace(): Promise<WorkspaceRestoreResult> {
    const database = await this.database;
    const transaction = database.transaction(["projects", "traces"], "readonly");
    const [project, trace] = await Promise.all([
      transaction.objectStore("projects").get("current"),
      transaction.objectStore("traces").get("current"),
    ]);
    await transaction.done;
    return WorkspaceDbMapper.toDomain(project, trace);
  }

  /** Saves the source project, selected rules and displayed trace in one transaction. */
  async saveWorkspace(workspace: SavedWorkspace): Promise<void> {
    const records = WorkspaceDbMapper.toDto(workspace);
    const database = await this.database;
    const transaction = database.transaction(["projects", "traces"], "readwrite");
    await Promise.all([
      transaction.objectStore("projects").put(records.project, "current"),
      transaction.objectStore("traces").put(records.trace, "current"),
      transaction.done,
    ]);
  }
}
