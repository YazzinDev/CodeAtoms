import type {
  WorkspaceRepository,
  WorkspaceRestoreResult,
} from "../../application/ports/WorkspaceRepository";
import type { SavedWorkspace } from "../../application/model/SavedWorkspace";
import type { ProjectDbDto } from "./dto/workspace/ProjectDbDto";
import { WorkspaceDbMapper } from "./mapper/WorkspaceDbMapper";
import { openWorkspaceDatabase } from "./workspaceDatabase";

/** Keeps the project and its trace in one transaction so interrupted writes cannot mix snapshots. */
export class IndexedDbWorkspaceRepository implements WorkspaceRepository {
  private connection: ReturnType<typeof openWorkspaceDatabase> | null = null;
  private pendingLoad: Promise<WorkspaceRestoreResult> | null = null;
  private savedTrace: SavedWorkspace["trace"] | undefined;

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
    const transaction = database.transaction(["projects", "traces"], "readwrite");
    const [project, trace] = await Promise.all([
      transaction.objectStore("projects").get("current"),
      transaction.objectStore("traces").get("current"),
    ]);
    const workspaceRestoreResult: WorkspaceRestoreResult = WorkspaceDbMapper.toDomain(
      project,
      trace,
    );
    // Invalid trace data is discarded while the saved source project remains available.
    if (trace != null && workspaceRestoreResult.workspace?.trace === null) {
      await transaction.objectStore("traces").delete("current");
    }
    await transaction.done;
    this.savedTrace = workspaceRestoreResult.workspace?.trace;
    return workspaceRestoreResult;
  }

  /** Saves the source project and selected rules, including changed traces in the same transaction. */
  async saveWorkspace(workspace: SavedWorkspace): Promise<void> {
    const database = await this.database;

    // Trace objects are immutable, so an unchanged reference can reuse the stored record.
    if (workspace.trace === this.savedTrace) {
      const projectRecord: ProjectDbDto = WorkspaceDbMapper.toProjectDbDto(workspace);
      await database.put("projects", projectRecord, "current");
      return;
    }

    const records = WorkspaceDbMapper.toDbDto(workspace);
    const transaction = database.transaction(["projects", "traces"], "readwrite");
    await Promise.all([
      transaction.objectStore("projects").put(records.project, "current"),
      transaction.objectStore("traces").put(records.trace, "current"),
      transaction.done,
    ]);
    this.savedTrace = workspace.trace;
  }
}
