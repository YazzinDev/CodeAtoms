import type {
  MappingDraft,
  MappingDraftsWithApproval,
} from "../../../application/model/MappingDraft";
import { VM_HACK_PATTERNS } from "../../../application/model/VmHackMapping";

/** Only matching Hack text retains its approval when restoring browser data. */
export function restoreMappingDrafts(savedDrafts: unknown): MappingDraftsWithApproval {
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
    if (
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
}
