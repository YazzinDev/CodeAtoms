import type { MappingDraftsWithApproval } from "../model/MappingDraft";

export interface MappingDraftRepository {
  load(): MappingDraftsWithApproval;
  save(drafts: MappingDraftsWithApproval): void;
  clear(): void;
}
