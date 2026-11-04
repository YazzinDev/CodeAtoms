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

  /** Defers browser access until a repository operation can report an opening failure. */
  private get database(): ReturnType<typeof openWorkspaceDatabase> {
    return (this.connection ??= openWorkspaceDatabase());
  }

  /** Loads both records from the same database snapshot before validating their contents. */
  async loadWorkspace(): Promise<WorkspaceRestoreResult> {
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

  /** Removes the saved project and trace while keeping the database available for subsequent saves. */
  async clearWorkspace(): Promise<void> {
    const database = await this.database;
    const transaction = database.transaction(["projects", "traces"], "readwrite");
    await Promise.all([
      transaction.objectStore("projects").delete("current"),
      transaction.objectStore("traces").delete("current"),
      transaction.done,
    ]);
  }
}
