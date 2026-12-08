import type { MappingDrafts, MappingDraftsWithApproval } from "../model/MappingDraft";
import type { MappingDraftRepository } from "../ports/MappingDraftRepository";
import { applyMappingValidation, mergeMappingDrafts } from "./MappingDraftRules";

type DraftChange = (current: MappingDraftsWithApproval) => MappingDraftsWithApproval;

interface MappingDraftState {
  readonly drafts: MappingDraftsWithApproval;
  readonly isRestoring: boolean;
  readonly storageError: boolean;
}

/** Coordinates edits, approvals and storage for one workspace. */
export class MappingDraftService {
  private readonly repository: MappingDraftRepository;
  private readonly listeners = new Set<() => void>();
  private state: MappingDraftState = { drafts: {}, isRestoring: true, storageError: false };
  private restoration?: Promise<boolean>;
  private lastOperation = Promise.resolve(true);
  private pendingChanges = 0;

  constructor(repository: MappingDraftRepository) {
    this.repository = repository;
  }

  getState = (): MappingDraftState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private update(changes: Partial<MappingDraftState>): void {
    this.state = { ...this.state, ...changes };
    for (const listener of this.listeners) {
      listener();
    }
  }

  restore(): Promise<boolean> {
    return (this.restoration ??= this.replaceDrafts(() => this.repository.load()));
  }

  edit = (vmPattern: string, hackText: string): Promise<boolean> =>
    this.changeDrafts((drafts) => mergeMappingDrafts(drafts, { [vmPattern]: hackText }));

  recordValidation = (
    vmPattern: string,
    testedHackText: string,
    passed: boolean,
  ): Promise<boolean> =>
    this.changeDrafts((drafts) =>
      applyMappingValidation(drafts, vmPattern, testedHackText, passed),
    );

  private changeDrafts(change: DraftChange): Promise<boolean> {
    // A pending load, import or deletion determines which text a validation applies to.
    if (this.pendingChanges > 0) {
      return this.enqueueChange(async () => {
        const drafts = this.applyChange(change);
        if (drafts) {
          await this.save(drafts);
        }
      });
    }

    // Show typing immediately even while earlier edits are still being saved.
    const drafts = this.applyChange(change);
    return drafts ? this.enqueue(() => this.save(drafts)) : Promise.resolve(true);
  }

  private applyChange(change: DraftChange): MappingDraftsWithApproval | undefined {
    const drafts = change(this.state.drafts);
    if (drafts === this.state.drafts) {
      return undefined;
    }
    this.update({ drafts });
    return drafts;
  }

  private async save(drafts: MappingDraftsWithApproval): Promise<void> {
    await this.repository.save(drafts);
    if (this.state.storageError) {
      this.update({ storageError: false });
    }
  }

  importDrafts = (imported: MappingDrafts): Promise<boolean> =>
    this.replaceDrafts(async () => {
      const drafts = mergeMappingDrafts(this.state.drafts, imported);
      if (drafts === this.state.drafts) {
        return;
      }
      await this.repository.save(drafts);
      return drafts;
    });

  clear = (): Promise<boolean> =>
    this.replaceDrafts(async () => {
      await this.repository.clear();
      return {};
    });

  /** Publish replacements only after storage succeeds. */
  private replaceDrafts(
    replace: () => Promise<MappingDraftsWithApproval | undefined>,
  ): Promise<boolean> {
    return this.enqueueChange(async () => {
      const drafts = await replace();
      if (drafts) {
        this.update({ drafts, isRestoring: false, storageError: false });
      }
    });
  }

  /** Later changes must use the drafts produced by all earlier changes. */
  private enqueueChange(operation: () => Promise<void>): Promise<boolean> {
    this.pendingChanges++;
    return this.enqueue(async () => {
      try {
        await operation();
      } finally {
        this.pendingChanges--;
      }
    });
  }

  /** Run storage operations in submission order and keep the queue usable after failures. */
  private enqueue(operation: () => Promise<void>): Promise<boolean> {
    this.lastOperation = this.lastOperation.then(async () => {
      try {
        await operation();
        return true;
      } catch {
        this.update({ isRestoring: false, storageError: true });
        return false;
      }
    });
    return this.lastOperation;
  }
}
