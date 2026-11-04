import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { IndexedDbWorkspaceRepository } from "../../src/infrastructure/persistence/IndexedDbWorkspaceRepository";
import { openWorkspaceDatabase } from "../../src/infrastructure/persistence/workspaceDatabase";
import type { SavedWorkspace } from "../../src/application/model/SavedWorkspace";
import { compiledExampleTrace } from "../../src/infrastructure/demo/compiledExampleTrace";

const workspace: SavedWorkspace = {
  sources: [{ sourceFileName: "Main.jack", sourceCode: "class Main {}" }],
  selectedOptimizationRules: [],
  trace: compiledExampleTrace,
};

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe("Browser workspace repository", () => {
  it("creates version one and restores complete data through a new repository", async () => {
    const repository = new IndexedDbWorkspaceRepository();
    expect((await repository.loadWorkspace()).workspace).toBeNull();
    await repository.saveWorkspace(workspace);
    const restored = await new IndexedDbWorkspaceRepository().loadWorkspace();
    expect(restored.workspace).toEqual(workspace);
    expect(restored.warning).toBeNull();
    const database = await openWorkspaceDatabase();
    expect(database.version).toBe(1);
    expect([...database.objectStoreNames]).toEqual(["projects", "traces"]);
    database.close();
  });

  it("preserves sources when the trace format is incompatible", async () => {
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openWorkspaceDatabase();
    await database.put("traces", { trace: "invalid" }, "current");
    const restored = await repository.loadWorkspace();
    expect(restored.workspace?.sources).toEqual(workspace.sources);
    expect(restored.workspace?.trace).toBeNull();
    expect(restored.warning).toContain("incompatible");
    database.close();
  });

  it("rejects corrupt project records without overwriting them", async () => {
    const database = await openWorkspaceDatabase();
    await database.put("projects", { sources: "broken" }, "current");
    await expect(new IndexedDbWorkspaceRepository().loadWorkspace()).rejects.toThrow();
    expect(await database.get("projects", "current")).toEqual({ sources: "broken" });
    database.close();
  });

  it("clears both saved records without deleting the schema", async () => {
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    await repository.clearWorkspace();
    expect((await repository.loadWorkspace()).workspace).toBeNull();
    const database = await openWorkspaceDatabase();
    expect(await database.get("traces", "current")).toBeUndefined();
    expect(database.version).toBe(1);
    database.close();
  });

  it("rejects a structurally valid trace with invalid fragment relations while preserving sources", async () => {
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openWorkspaceDatabase();
    const traceRecord = (await database.get("traces", "current")) as {
      trace: { representations: unknown[] };
    };
    traceRecord.trace.representations = [];
    await database.put("traces", traceRecord, "current");
    const restored = await repository.loadWorkspace();
    expect(restored.workspace?.sources).toEqual(workspace.sources);
    expect(restored.workspace?.trace).toBeNull();
    expect(restored.warning).toContain("incompatible");
    database.close();
  });
});
