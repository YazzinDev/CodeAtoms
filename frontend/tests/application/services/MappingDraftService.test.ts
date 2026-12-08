import { describe, expect, it, vi } from "vitest";
import type { MappingDraftRepository } from "../../../src/application/ports/MappingDraftRepository";
import { MappingDraftService } from "../../../src/application/services/MappingDraftService";

const add = { hackText: "D=M", approvedHackText: null };

function createRepository(): MappingDraftRepository {
  return {
    load: async () => ({ add }),
    save: vi.fn(async () => {}),
    clear: vi.fn(async () => {}),
  };
}

function pendingWrite() {
  let finish!: () => void;
  const promise = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { promise, finish };
}

describe("Mapping draft service", () => {
  it("shows new edits immediately and saves them in order", async () => {
    const repository = createRepository();
    const firstWrite = pendingWrite();
    vi.mocked(repository.save).mockReturnValueOnce(firstWrite.promise);
    const mappingDraftService = new MappingDraftService(repository);
    await mappingDraftService.restore();

    const first = mappingDraftService.edit("add", "D=A");
    const second = mappingDraftService.edit("add", "D=D+M");
    expect(mappingDraftService.getState().drafts.add.hackText).toBe("D=D+M");
    await Promise.resolve();
    expect(repository.save).toHaveBeenCalledTimes(1);

    firstWrite.finish();
    await Promise.all([first, second]);
    expect(repository.save).toHaveBeenLastCalledWith({
      add: { hackText: "D=D+M", approvedHackText: null },
    });
  });

  it("applies a pending validation to matching text after an import completes", async () => {
    const repository = createRepository();
    const importing = pendingWrite();
    vi.mocked(repository.save).mockReturnValueOnce(importing.promise);
    const mappingDraftService = new MappingDraftService(repository);
    await mappingDraftService.restore();

    const imported = mappingDraftService.importDrafts({ sub: "D=D-M" });
    const validated = mappingDraftService.recordValidation("add", "D=M", true);
    expect(mappingDraftService.getState().drafts).toEqual({ add });
    importing.finish();
    await Promise.all([imported, validated]);

    expect(repository.save).toHaveBeenLastCalledWith({
      add: { hackText: "D=M", approvedHackText: "D=M" },
      sub: { hackText: "D=D-M", approvedHackText: null },
    });
  });

  it("ignores validation for text replaced by an import", async () => {
    const repository = createRepository();
    const mappingDraftService = new MappingDraftService(repository);
    await mappingDraftService.restore();

    await Promise.all([
      mappingDraftService.importDrafts({ add: "D=A" }),
      mappingDraftService.recordValidation("add", "D=M", true),
    ]);

    expect(mappingDraftService.getState().drafts.add).toEqual({
      hackText: "D=A",
      approvedHackText: null,
    });
    expect(repository.save).toHaveBeenCalledTimes(1);
  });

  it("keeps deleted drafts cleared when validation finishes during deletion", async () => {
    const repository = createRepository();
    const mappingDraftService = new MappingDraftService(repository);
    await mappingDraftService.restore();

    await Promise.all([
      mappingDraftService.clear(),
      mappingDraftService.recordValidation("add", "D=M", true),
    ]);

    expect(mappingDraftService.getState().drafts).toEqual({});
    expect(repository.save).not.toHaveBeenCalled();
  });

  it("keeps a save error visible when an identical import does not write anything", async () => {
    const repository = createRepository();
    vi.mocked(repository.save).mockRejectedValueOnce(new Error("Storage unavailable"));
    const mappingDraftService = new MappingDraftService(repository);
    await mappingDraftService.restore();

    await mappingDraftService.edit("add", "D=A");
    await mappingDraftService.importDrafts({ add: "D=A" });

    expect(repository.save).toHaveBeenCalledTimes(1);
    expect(mappingDraftService.getState().storageError).toBe(true);
  });

  it("keeps the original drafts after a failed deletion and accepts later writes", async () => {
    const repository = createRepository();
    vi.mocked(repository.clear).mockRejectedValueOnce(new Error("Storage unavailable"));
    const mappingDraftService = new MappingDraftService(repository);
    await mappingDraftService.restore();

    expect(await mappingDraftService.clear()).toBe(false);
    expect(mappingDraftService.getState()).toMatchObject({ drafts: { add }, storageError: true });
    await mappingDraftService.recordValidation("add", "D=M", true);

    expect(mappingDraftService.getState().storageError).toBe(false);
    expect(repository.save).toHaveBeenCalledWith({ add: { ...add, approvedHackText: "D=M" } });
  });
});
