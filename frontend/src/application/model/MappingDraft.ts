/** Editable Hack text keyed by VM pattern. */
export type MappingDrafts = Readonly<Record<string, string>>;

export interface MappingDraft {
  readonly hackText: string;
  readonly approvedHackText: string | null;
}

export type MappingDraftsWithApproval = Readonly<Record<string, MappingDraft>>;
