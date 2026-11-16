// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useVmHackMappings } from "../../../src/presentation/hooks/useVmHackMappings";

const STORAGE_KEY = "compiler-explorer.vm-hack-mappings";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("VM mapping drafts", () => {
  it("preserves older drafts and keeps them untested when saving another mapping", () => {
    // Arrange
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ add: "D=M", sub: "D=A" }));
    const hook = renderHook(() => useVmHackMappings());
    expect(hook.result.current.mappingDrafts).toEqual({ add: "D=M", sub: "D=A" });
    expect(hook.result.current.vmHackMappings).toEqual([]);

    // Act
    act(() => hook.result.current.setMappingDraft("add", "D=D+M"));
    hook.unmount();
    const restored = renderHook(() => useVmHackMappings());

    // Assert
    expect(restored.result.current.mappingDrafts).toEqual({ add: "D=D+M", sub: "D=A" });
    expect(restored.result.current.vmHackMappings).toEqual([]);
  });

  it("marks imported mappings untested and keeps unrelated approvals", () => {
    // Arrange
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        add: { hackText: "D=M", approvedHackText: "D=M" },
        sub: { hackText: "D=A", approvedHackText: "D=A" },
      }),
    );
    const hook = renderHook(() => useVmHackMappings());

    // Act
    act(() => {
      expect(hook.result.current.importMappingDrafts({ add: "D=M" })).toBe(true);
    });

    // Assert
    expect(hook.result.current.approvedVmPatterns.has("add")).toBe(false);
    expect(hook.result.current.vmHackMappings).toEqual([{ vm: "sub", hack: ["D=A"] }]);
    hook.unmount();
    const restored = renderHook(() => useVmHackMappings());
    expect(restored.result.current.approvedVmPatterns.has("add")).toBe(false);
    expect(restored.result.current.approvedVmPatterns.has("sub")).toBe(true);
  });
});
