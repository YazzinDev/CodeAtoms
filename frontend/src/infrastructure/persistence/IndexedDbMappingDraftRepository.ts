import type { MappingDraftsWithApproval } from "../../application/model/MappingDraft";
import type { MappingDraftRepository } from "../../application/ports/MappingDraftRepository";
import { restoreMappingDrafts } from "./mapper/restoreMappingDrafts";
import { openWorkspaceDatabase } from "./workspaceDatabase";

/** Stores the mapping drafts shared by all projects in this browser. */
export class IndexedDbMappingDraftRepository implements MappingDraftRepository {
  private connection: ReturnType<typeof openWorkspaceDatabase> | null = null;

  private get database(): ReturnType<typeof openWorkspaceDatabase> {
    return (this.connection ??= openWorkspaceDatabase());
  }

  async load(): Promise<MappingDraftsWithApproval> {
    const database = await this.database;
    return restoreMappingDrafts(await database.get("mappings", "current"));
  }

  async save(drafts: MappingDraftsWithApproval): Promise<void> {
    const database = await this.database;
    await database.put("mappings", drafts, "current");
  }

  async clear(): Promise<void> {
    const database = await this.database;
    await database.delete("mappings", "current");
  }
}
