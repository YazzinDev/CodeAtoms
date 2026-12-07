// @vitest-environment jsdom
import { LocalStorageMappingDraftRepository } from "../../../src/infrastructure/persistence/LocalStorageMappingDraftRepository";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useVmHackMappings } from "../../../src/presentation/hooks/useVmHackMappings";

const repository = new LocalStorageMappingDraftRepository();
const STORAGE_KEY = "compiler-explorer.vm-hack-mappings";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("VM mapping drafts", () => {
  it("preserves older drafts and keeps them untested when saving another mapping", () => {
    // Arrange
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ add: "D=M", sub: "D=A" }));
    const hook = renderHook(() => useVmHackMappings(repository));
    expect(hook.result.current.mappingDrafts).toEqual({ add: "D=M", sub: "D=A" });
    expect(hook.result.current.vmHackMappings).toEqual([]);

    // Act
    act(() => hook.result.current.setMappingDraft("add", "D=D+M"));
    hook.unmount();
    const restored = renderHook(() => useVmHackMappings(repository));

    // Assert
    expect(restored.result.current.mappingDrafts).toEqual({ add: "D=D+M", sub: "D=A" });
    expect(restored.result.current.vmHackMappings).toEqual([]);
  });

  it("keeps matching and unrelated approvals when importing new and changed drafts", () => {
    // Arrange
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        add: { hackText: "D=M", approvedHackText: "D=M" },
        sub: { hackText: "D=A", approvedHackText: "D=A" },
        or: { hackText: "D=D|M", approvedHackText: "D=D|M" },
      }),
    );
    const hook = renderHook(() => useVmHackMappings(repository));

    // Act
    act(() => {
      expect(
        hook.result.current.importMappingDrafts({ add: "D=M", sub: "D=D-M", neg: "M=-M" }),
      ).toBe(true);
    });

    // Assert
    expect(hook.result.current.vmHackMappings).toEqual([
      { vm: "add", hack: ["D=M"] },
      { vm: "or", hack: ["D=D|M"] },
    ]);
    hook.unmount();
    const restored = renderHook(() => useVmHackMappings(repository));
    expect(restored.result.current.mappingDrafts).toEqual({
      add: "D=M",
      sub: "D=D-M",
      or: "D=D|M",
      neg: "M=-M",
    });
    expect(restored.result.current.approvedVmPatterns).toEqual(new Set(["add", "or"]));
  });

  it("keeps edits in memory but rejects an import or deletion when storage fails", () => {
    const unavailable = () => {
      throw new Error("Storage unavailable");
    };
    const drafts = { load: () => ({}), save: unavailable, clear: unavailable };
    const hook = renderHook(() => useVmHackMappings(drafts));

    act(() => hook.result.current.setMappingDraft("add", "D=M"));
    expect(hook.result.current.storageError).toBe(true);

    act(() => {
      expect(hook.result.current.importMappingDrafts({ add: "D=A" })).toBe(false);
      expect(hook.result.current.clearMappingDrafts()).toBe(false);
    });
    expect(hook.result.current.mappingDrafts).toEqual({ add: "D=M" });
  });
});
