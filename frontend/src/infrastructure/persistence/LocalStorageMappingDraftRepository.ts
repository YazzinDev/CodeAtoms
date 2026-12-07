import type { MappingDraft, MappingDraftsWithApproval } from "../../application/model/MappingDraft";
import { VM_HACK_PATTERNS } from "../../application/model/VmHackMapping";
import type { MappingDraftRepository } from "../../application/ports/MappingDraftRepository";

const STORAGE_KEY = "compiler-explorer.vm-hack-mappings";

export class LocalStorageMappingDraftRepository implements MappingDraftRepository {
  load(): MappingDraftsWithApproval {
    return readMappingDrafts();
  }

  save(drafts: MappingDraftsWithApproval): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  }

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  }
}

/** Restores saved mapping drafts and their matching approval information. */
function readMappingDrafts(): MappingDraftsWithApproval {
  try {
    const savedDrafts: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    // Saved drafts must be an object with VM patterns as keys.
    if (typeof savedDrafts !== "object" || savedDrafts === null || Array.isArray(savedDrafts)) {
      return {};
    }
    const restoredDrafts: Record<string, MappingDraft> = {};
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
