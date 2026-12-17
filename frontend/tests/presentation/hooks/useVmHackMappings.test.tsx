// @vitest-environment jsdom
import { workspaceAdapters } from "../support/workspaceAdapters";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useVmHackMappings } from "../../../src/presentation/hooks/useVmHackMappings";

const repository = workspaceAdapters.mappingDraftRepository;

beforeEach(() => repository.clear());
afterEach(cleanup);

describe("VM mapping drafts", () => {
  it("preserves unapproved drafts and keeps them untested when saving another mapping", async () => {
    // Arrange
    await repository.save({
      add: { hackText: "D=M", approvedHackText: null },
      sub: { hackText: "D=A", approvedHackText: null },
    });
    const hook = renderHook(() => useVmHackMappings(repository));
    await waitFor(() => expect(hook.result.current.isRestoring).toBe(false));
    expect(hook.result.current.editor.mappingDrafts).toEqual({ add: "D=M", sub: "D=A" });
    expect(hook.result.current.vmHackMappings).toEqual([]);

    // Act
    await act(() => hook.result.current.editor.onEditMapping("add", "D=D+M"));
    hook.unmount();
    const restored = renderHook(() => useVmHackMappings(repository));
    await waitFor(() => expect(restored.result.current.isRestoring).toBe(false));

    // Assert
    expect(restored.result.current.editor.mappingDrafts).toEqual({ add: "D=D+M", sub: "D=A" });
    expect(restored.result.current.vmHackMappings).toEqual([]);
  });

  it("keeps matching and unrelated approvals when importing new and changed drafts", async () => {
    // Arrange
    await repository.save({
      add: { hackText: "D=M", approvedHackText: "D=M" },
      sub: { hackText: "D=A", approvedHackText: "D=A" },
      or: { hackText: "D=D|M", approvedHackText: "D=D|M" },
    });
    const hook = renderHook(() => useVmHackMappings(repository));
    await waitFor(() => expect(hook.result.current.isRestoring).toBe(false));

    // Act
    await act(async () => {
      expect(
        await hook.result.current.editor.onImportMappings({
          add: "D=M",
          sub: "D=D-M",
          neg: "M=-M",
        }),
      ).toBe(true);
    });

    // Assert
    expect(hook.result.current.vmHackMappings).toEqual([
      { vm: "add", hack: ["D=M"] },
      { vm: "or", hack: ["D=D|M"] },
    ]);
    hook.unmount();
    const restored = renderHook(() => useVmHackMappings(repository));
    await waitFor(() => expect(restored.result.current.isRestoring).toBe(false));
    expect(restored.result.current.editor.mappingDrafts).toEqual({
      add: "D=M",
      sub: "D=D-M",
      or: "D=D|M",
      neg: "M=-M",
    });
    expect(restored.result.current.editor.approvedVmPatterns).toEqual(new Set(["add", "or"]));
  });

  it("keeps edits in memory but rejects an import or deletion when storage fails", async () => {
    const unavailable = async () => {
      throw new Error("Storage unavailable");
    };
    const drafts = { load: async () => ({}), save: unavailable, clear: unavailable };
    const hook = renderHook(() => useVmHackMappings(drafts));
    await waitFor(() => expect(hook.result.current.isRestoring).toBe(false));

    await act(async () => {
      await hook.result.current.editor.onEditMapping("add", "D=M");
    });
    expect(hook.result.current.editor.storageError).toBe(true);

    await act(async () => {
      expect(await hook.result.current.editor.onImportMappings({ add: "D=A" })).toBe(false);
      expect(await hook.result.current.editor.onDeleteMappings()).toBe(false);
    });
    expect(hook.result.current.editor.mappingDrafts).toEqual({ add: "D=M" });
  });
});
