import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IndexedDbMappingDraftRepository } from "../../../src/infrastructure/persistence/IndexedDbMappingDraftRepository";
import { openWorkspaceDatabase } from "../../../src/infrastructure/persistence/workspaceDatabase";

const approved = { hackText: "D=D+M", approvedHackText: "D=D+M" };

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Browser mapping drafts", () => {
  it("restores drafts and approvals across sessions and clears them independently", async () => {
    const repository = new IndexedDbMappingDraftRepository();
    const drafts = { add: approved, sub: { hackText: "D=D-M", approvedHackText: null } };

    await repository.save(drafts);
    const restored = new IndexedDbMappingDraftRepository();
    expect(await restored.load()).toEqual(drafts);

    await restored.clear();
    expect(await repository.load()).toEqual({});
  });

  it("restores only known mappings and drops approvals for different text", async () => {
    const database = await openWorkspaceDatabase();
    await database.put(
      "mappings",
      {
        add: approved,
        sub: { hackText: "D=D-M", approvedHackText: "D=M" },
        unknown: approved,
      },
      "current",
    );
    database.close();

    expect(await new IndexedDbMappingDraftRepository().load()).toEqual({
      add: approved,
      sub: { hackText: "D=D-M", approvedHackText: null },
    });
  });

  it("creates an empty mappings store while keeping the existing project and trace", async () => {
    const previous = await openDB("compiler-explorer", 1, {
      upgrade(database) {
        database.createObjectStore("projects");
        database.createObjectStore("traces");
      },
    });
    await previous.put("projects", { name: "Main" }, "current");
    await previous.put("traces", { id: 1 }, "current");
    previous.close();

    const repository = new IndexedDbMappingDraftRepository();
    expect(await repository.load()).toEqual({});

    const database = await openWorkspaceDatabase();
    expect(await database.get("projects", "current")).toEqual({ name: "Main" });
    expect(await database.get("traces", "current")).toEqual({ id: 1 });
    database.close();
  });
});
