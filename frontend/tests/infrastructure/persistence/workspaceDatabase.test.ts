import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openWorkspaceDatabase } from "../../../src/infrastructure/persistence/workspaceDatabase";

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("reports a blocked upgrade and closes the late connection when the other tab exits", async () => {
  const otherTab = await openDB("compiler-explorer", 1, {
    upgrade(database) {
      database.createObjectStore("projects");
      database.createObjectStore("traces");
    },
  });
  await otherTab.put("projects", { name: "Main" }, "current");

  try {
    await expect(openWorkspaceDatabase()).rejects.toThrow(
      "Close other Compiler Explorer tabs and reload to update browser storage.",
    );
  } finally {
    otherTab.close();
  }

  // The retry waits behind the original upgrade in the IndexedDB connection queue.
  const closeConnection = vi.spyOn(IDBDatabase.prototype, "close");
  const retry = await openWorkspaceDatabase();
  try {
    expect(closeConnection).toHaveBeenCalledOnce();
    expect(await retry.get("projects", "current")).toEqual({ name: "Main" });
    expect(retry.objectStoreNames.contains("mappings")).toBe(true);
  } finally {
    retry.close();
  }
});

it("releases the workspace when another tab requests a newer version", async () => {
  const workspace = await openWorkspaceDatabase();
  const nextVersion = workspace.version + 1;

  const otherTab = await openDB(workspace.name, nextVersion);
  try {
    expect(otherTab.version).toBe(nextVersion);
    expect(() => workspace.transaction("projects")).toThrow(
      expect.objectContaining({ name: "InvalidStateError" }),
    );
  } finally {
    otherTab.close();
  }
});
