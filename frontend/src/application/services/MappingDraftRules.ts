import type { MappingDrafts, MappingDraftsWithApproval } from "../model/MappingDraft";
import { VM_HACK_PATTERNS, type VmHackMapping } from "../model/VmHackMapping";

/** Preserve approval only for unchanged text, whether edited or imported. */
export function mergeMappingDrafts(
  current: MappingDraftsWithApproval,
  changes: MappingDrafts,
): MappingDraftsWithApproval {
  const changed = Object.entries(changes).filter(
    ([pattern, text]) => current[pattern]?.hackText !== text,
  );
  if (changed.length === 0) {
    return current;
  }

  const merged = { ...current };
  for (const [pattern, hackText] of changed) {
    merged[pattern] = { hackText, approvedHackText: null };
  }
  return merged;
}

/** Apply a validation result only to the exact draft submitted for testing. */
export function applyMappingValidation(
  current: MappingDraftsWithApproval,
  pattern: string,
  testedText: string,
  passed: boolean,
): MappingDraftsWithApproval {
  const draft = current[pattern];
  const approvedHackText = passed ? testedText : null;
  if (draft?.hackText !== testedText || draft.approvedHackText === approvedHackText) {
    return current;
  }
  return { ...current, [pattern]: { hackText: testedText, approvedHackText } };
}

/** Expose every draft for editing and only approved mappings for compilation. */
export function selectMappings(drafts: MappingDraftsWithApproval) {
  // Keep all saved text available to the editor, including untested drafts.
  const mappingDrafts: MappingDrafts = Object.fromEntries(
    Object.entries(drafts).map(([vmPattern, storedDraft]) => [vmPattern, storedDraft.hackText]),
  );
  const approvedVmPatterns = new Set(
    VM_HACK_PATTERNS.filter((vmPattern) => {
      const storedDraft = drafts[vmPattern];
      return (
        storedDraft !== undefined &&
        storedDraft.hackText.trim() !== "" &&
        storedDraft.hackText === storedDraft.approvedHackText
      );
    }),
  );
  const vmHackMappings: readonly VmHackMapping[] = VM_HACK_PATTERNS.flatMap((vmPattern) => {
    // Send a mapping only if its current text matches its approved text.
    if (!approvedVmPatterns.has(vmPattern)) {
      return [];
    }
    return [{ vm: vmPattern, hack: drafts[vmPattern].hackText.split(/\r?\n/) }];
  });
  return { mappingDrafts, approvedVmPatterns, vmHackMappings };
}
