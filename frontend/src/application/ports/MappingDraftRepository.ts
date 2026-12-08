import type { MappingDraftsWithApproval } from "../model/MappingDraft";

export interface MappingDraftRepository {
  load(): Promise<MappingDraftsWithApproval>;
  save(drafts: MappingDraftsWithApproval): Promise<void>;
  clear(): Promise<void>;
}
