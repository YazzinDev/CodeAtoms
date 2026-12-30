import { RelationType } from "../../../src/domain/model/relation/RelationType";
import { VmFragmentType } from "../../../src/domain/model/fragment/VmFragmentType";
import {
  bootstrapFixtureFragments,
  bootstrapTrace,
  osFixtureFragments,
  osModuleTrace,
} from "../../fixtures/live-compilation/compilationTraces";
import { TargetCompiler } from "../../../src/application/model/TargetCompiler";
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, assert, beforeEach, describe, expect, it, vi } from "vitest";
import { IndexedDbWorkspaceRepository } from "../../../src/infrastructure/persistence/IndexedDbWorkspaceRepository";
import { openWorkspaceDatabase } from "../../../src/infrastructure/persistence/workspaceDatabase";
import type { SavedWorkspace } from "../../../src/application/model/SavedWorkspace";
import type { WorkspaceRestoreResult } from "../../../src/application/ports/WorkspaceRepository";
import { deepTreeTrace } from "../../fixtures/tree/largeTrees";
import { compiledExampleTrace } from "../../fixtures/demo/compiledExampleTrace";
import type { CompilationTraceDbDto } from "../../../src/infrastructure/persistence/dto/CompilationTraceDbDto";
import { CompilationTraceDbMapper } from "../../../src/infrastructure/persistence/mapper/CompilationTraceDbMapper";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";
import customRepresentationJson from "../../../../backend/src/test/resources/trace-contract/custom-representation.expected.json?raw";

function savedWorkspace(): SavedWorkspace {
  return {
    sources: [{ sourceFileName: "Main.jack", sourceCode: "class Main {}" }],
    selectedCompiler: TargetCompiler.JACK,
    selectedOptimizationRules: [],
    trace: structuredClone(compiledExampleTrace),
  };
}

const openedDatabases: Awaited<ReturnType<typeof openWorkspaceDatabase>>[] = [];

async function openTestDatabase() {
  const database = await openWorkspaceDatabase();
  openedDatabases.push(database);
  return database;
}

beforeEach(() => {
  vi.stubGlobal("indexedDB", new IDBFactory());
});

afterEach(() => {
  for (const database of openedDatabases.splice(0)) {
    database.close();
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Browser workspace repository", () => {
  it("saves and restores all 10,001 nodes of a deeply nested AST", async () => {
    // Arrange
    const repository = new IndexedDbWorkspaceRepository();
    const workspace = { ...savedWorkspace(), trace: deepTreeTrace(10_000) };

    // Act
    await repository.saveWorkspace(workspace);
    const restored = await new IndexedDbWorkspaceRepository().loadWorkspace();

    // Assert
    const tree = restored.workspace?.trace?.representations[0].content;
    assert(tree && "root" in tree);
    let node = tree.root;
    for (let depth = 0; depth < 10_000; depth++) {
      node = node.children[0];
    }
    expect(node).toEqual({ fragmentId: "node_10000", label: "Node 10000", children: [] });
    expect(restored.workspace?.trace?.relations).toHaveLength(10_000);
  });

  it("restores the selected Pascal compiler while retaining the current trace", async () => {
    const repository = new IndexedDbWorkspaceRepository();
    const workspace = { ...savedWorkspace(), selectedCompiler: TargetCompiler.PASCAL };
    await repository.saveWorkspace(workspace);

    const restored = await new IndexedDbWorkspaceRepository().loadWorkspace();

    expect(restored.workspace).toEqual(workspace);
  });

  it("restores an existing project without a compiler selection as Jack", async () => {
    const database = await openTestDatabase();
    const previousProject = { sources: savedWorkspace().sources, selectedOptimizationRules: [] };
    await database.put("projects", previousProject, "current");

    const restored = await new IndexedDbWorkspaceRepository().loadWorkspace();

    expect(restored.workspace?.selectedCompiler).toBe(TargetCompiler.JACK);
    expect(restored.workspace?.sources).toEqual(previousProject.sources);
  });

  it("restores the selected example with its sources when its trace is bundled", async () => {
    const repository = new IndexedDbWorkspaceRepository();
    const workspace: SavedWorkspace = {
      sources: [{ sourceFileName: "Hello.pas", sourceCode: "program Hello; begin end." }],
      selectedCompiler: TargetCompiler.PASCAL,
      selectedOptimizationRules: [],
      exampleId: "pascal-hello",
      trace: null,
    };
    await repository.saveWorkspace(workspace);

    const restored = await new IndexedDbWorkspaceRepository().loadWorkspace();

    expect(restored.workspace).toEqual(workspace);
  });

  it.each(["saved", "restored"])(
    "saves checkbox selections without mapping or writing the %s trace",
    async (workspaceOrigin) => {
      // Arrange
      const repository = new IndexedDbWorkspaceRepository();
      const workspace = savedWorkspace();
      await repository.saveWorkspace(workspace);
      const workspaceRestoreResult: WorkspaceRestoreResult =
        workspaceOrigin === "restored" ? await repository.loadWorkspace() : { workspace };
      const workspaceToEdit: SavedWorkspace = workspaceRestoreResult.workspace!;
      const editedWorkspace: SavedWorkspace = {
        ...workspaceToEdit,
        selectedOptimizationRules: ["CONSTANT_FOLDING"],
      };
      const traceMappingSpy = vi.spyOn(CompilationTraceDbMapper, "toDbDto");
      const databaseWriteSpy = vi.spyOn(IDBObjectStore.prototype, "put");

      // Act
      await repository.saveWorkspace(editedWorkspace);

      // Assert
      expect(traceMappingSpy).not.toHaveBeenCalled();
      expect(databaseWriteSpy).toHaveBeenCalledExactlyOnceWith(
        {
          sources: workspace.sources,
          selectedCompiler: TargetCompiler.JACK,
          selectedOptimizationRules: ["CONSTANT_FOLDING"],
        },
        "current",
      );
      const reloadedWorkspaceRepository = new IndexedDbWorkspaceRepository();
      const reloadedWorkspaceResult = await reloadedWorkspaceRepository.loadWorkspace();
      expect(reloadedWorkspaceResult.workspace).toEqual(editedWorkspace);
    },
  );

  it("persists trace removal after saving checkbox selections", async () => {
    // Arrange
    const repository = new IndexedDbWorkspaceRepository();
    const workspace = savedWorkspace();
    await repository.saveWorkspace(workspace);
    const selectedWorkspace: SavedWorkspace = {
      ...workspace,
      selectedOptimizationRules: ["CONSTANT_FOLDING"],
    };
    await repository.saveWorkspace(selectedWorkspace);
    const workspaceWithoutTrace: SavedWorkspace = { ...selectedWorkspace, trace: null };

    // Act
    await repository.saveWorkspace(workspaceWithoutTrace);

    // Assert
    const reloadedWorkspaceRepository = new IndexedDbWorkspaceRepository();
    const reloadedWorkspaceResult = await reloadedWorkspaceRepository.loadWorkspace();
    expect(reloadedWorkspaceResult.workspace).toEqual(workspaceWithoutTrace);
    const database = await openTestDatabase();
    const storedTraceRecord = await database.get("traces", "current");
    expect(storedTraceRecord).toBeNull();
  });

  it("shares one pending load between concurrent workspace readers", async () => {
    // Arrange
    const repository = new IndexedDbWorkspaceRepository();
    const workspace = savedWorkspace();
    await repository.saveWorkspace(workspace);

    // Act
    const firstLoad = repository.loadWorkspace();
    const concurrentLoad = repository.loadWorkspace();
    const restored = await firstLoad;

    // Assert
    expect(concurrentLoad).toBe(firstLoad);
    expect(restored.workspace).toEqual(workspace);
  });

  it("reads saved workspace changes after an earlier load has finished", async () => {
    // Arrange
    const repository = new IndexedDbWorkspaceRepository();
    const workspace = savedWorkspace();
    await repository.saveWorkspace(workspace);
    const firstLoad = repository.loadWorkspace();
    await firstLoad;
    const updatedWorkspace = { ...workspace, sources: [] };
    await repository.saveWorkspace(updatedWorkspace);

    // Act
    const laterLoad = repository.loadWorkspace();
    const restored = await laterLoad;

    // Assert
    expect(laterLoad).not.toBe(firstLoad);
    expect(restored.workspace).toEqual(updatedWorkspace);
  });

  it("loads a corrected project after an earlier workspace load failed", async () => {
    // Arrange
    const database = await openTestDatabase();
    await database.put("projects", { sources: "broken" }, "current");
    const repository = new IndexedDbWorkspaceRepository();
    const failedLoad = await repository.loadWorkspace().catch((error: unknown) => error);
    const workspace = savedWorkspace();
    await repository.saveWorkspace(workspace);

    // Act
    const restored = await repository.loadWorkspace();

    // Assert
    expect(failedLoad).toBeInstanceOf(Error);
    expect(restored.workspace).toEqual(workspace);
  });

  it("creates separate stores for projects, traces and mappings", async () => {
    // Arrange
    const repository = new IndexedDbWorkspaceRepository();

    // Act
    const restored = await repository.loadWorkspace();
    const database = await openTestDatabase();

    // Assert
    expect(restored.workspace).toBeNull();
    expect(database.version).toBe(2);
    expect([...database.objectStoreNames]).toEqual(["mappings", "projects", "traces"]);
  });

  it("restores every saved workspace field through a new repository instance", async () => {
    // Arrange
    const workspace = savedWorkspace();
    const repository = new IndexedDbWorkspaceRepository();

    // Act
    await repository.saveWorkspace(workspace);
    const restored = await new IndexedDbWorkspaceRepository().loadWorkspace();

    // Assert
    expect(restored.workspace).toEqual(workspace);
  });

  it.each([
    {
      trace: osModuleTrace,
      representationId: "VM_OS_Math",
      sourceName: "Math (OS)",
      vmCode: "push constant 3",
      hackTarget: osFixtureFragments.libraryHack,
    },
    {
      trace: bootstrapTrace,
      representationId: "VM_BOOTSTRAP",
      sourceName: "Bootstrap",
      vmCode: "call Sys.init 0",
      hackTarget: bootstrapFixtureFragments.stackHack,
    },
  ])(
    "restores the saved $sourceName module as shared machine code",
    async ({ trace: createTrace, representationId, sourceName, vmCode, hackTarget }) => {
      // Arrange
      const trace = createTrace();
      const workspace = { ...savedWorkspace(), trace };
      const vmFragmentId = "legacy-vm-instruction";
      const legacyTrace = {
        ...trace,
        representations: [
          ...trace.representations.map((representation) =>
            representation.id === "HACK" || representation.id === "BINARY"
              ? { ...representation, sources: [...representation.sources, sourceName] }
              : representation,
          ),
          {
            id: representationId,
            displayName: "VM",
            sources: [sourceName],
            fragments: [{ id: vmFragmentId, type: VmFragmentType.VM_INSTRUCTION }],
            content: {
              text: vmCode,
              syntax: "vm",
              fragmentTextMappings: [
                {
                  fragmentId: vmFragmentId,
                  ranges: [{ startOffset: 0, endOffset: vmCode.length - 1 }],
                },
              ],
              lineNumberMappings: [],
            },
          },
        ],
        relations: [
          ...trace.relations,
          {
            id: "legacy-vm-to-hack",
            type: RelationType.MAPS_TO,
            sources: new Set([vmFragmentId]),
            targets: new Set([hackTarget]),
          },
        ],
      };
      await new IndexedDbWorkspaceRepository().saveWorkspace({ ...workspace, trace: legacyTrace });

      // Act
      const restored = await new IndexedDbWorkspaceRepository().loadWorkspace();

      // Assert
      expect(restored.workspace).toEqual(workspace);
    },
  );

  it("restores a trace with a producer-defined representation name and fragment type", async () => {
    const workspace: SavedWorkspace = {
      ...savedWorkspace(),
      trace: deserializeCompilationTrace(customRepresentationJson),
    };
    await new IndexedDbWorkspaceRepository().saveWorkspace(workspace);

    const restored = await new IndexedDbWorkspaceRepository().loadWorkspace();

    expect(restored.workspace).toEqual(workspace);
    expect(restored.workspace?.trace?.representations[0].displayName).toBe("Pascal source");
    expect(restored.workspace?.trace?.representations[0].fragments[0].type).toBe(
      "PASCAL_INTEGER_LITERAL",
    );
  });

  it("restores source files but omits a trace with an incompatible database shape", async () => {
    // Arrange
    const workspace = savedWorkspace();
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openTestDatabase();
    await database.put("traces", { trace: "invalid" }, "current");

    // Act
    const restored = await repository.loadWorkspace();

    // Assert
    expect(restored.workspace?.sources).toEqual(workspace.sources);
    expect(restored.workspace?.trace).toBeNull();
    expect(await database.get("traces", "current")).toBeUndefined();
  });

  it("deletes an incompatible trace with the former source field", async () => {
    const workspace = savedWorkspace();
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openTestDatabase();
    const traceRecord = (await database.get("traces", "current")) as {
      trace: { representations: Record<string, unknown>[] };
    };
    const firstRepresentation = traceRecord.trace.representations[0];
    delete firstRepresentation.sources;
    firstRepresentation.sourceFile = "Main.jack";
    await database.put("traces", traceRecord, "current");

    const restored = await repository.loadWorkspace();

    expect(restored.workspace?.sources).toEqual(workspace.sources);
    expect(restored.workspace?.trace).toBeNull();
    expect(await database.get("traces", "current")).toBeUndefined();
  });

  it("deletes a saved trace with a root array and keeps the project", async () => {
    // Arrange
    const workspace: SavedWorkspace = {
      ...savedWorkspace(),
      selectedOptimizationRules: ["CONSTANT_FOLDING"],
    };
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openTestDatabase();
    const traceRecord = (await database.get("traces", "current")) as {
      trace: { representations: { content: Record<string, unknown> }[] };
    };
    const treeIndex = workspace.trace!.representations.findIndex(
      (representation) => "root" in representation.content,
    );
    const tree = workspace.trace!.representations[treeIndex].content;
    assert("root" in tree);
    traceRecord.trace.representations[treeIndex].content = { roots: [tree.root] };
    await database.put("traces", traceRecord, "current");

    // Act
    const restored = await repository.loadWorkspace();

    // Assert
    expect(restored.workspace).toEqual({ ...workspace, trace: null });
    expect(await database.get("traces", "current")).toBeUndefined();
  });

  it("deletes a saved trace without line number mappings and keeps its sources", async () => {
    const workspace = savedWorkspace();
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openTestDatabase();
    const traceRecord = (await database.get("traces", "current")) as {
      trace: { representations: { content: Record<string, unknown> }[] };
    };
    delete traceRecord.trace.representations[0].content.lineNumberMappings;
    await database.put("traces", traceRecord, "current");

    const restored = await repository.loadWorkspace();

    expect(restored.workspace?.sources).toEqual(workspace.sources);
    expect(restored.workspace?.trace).toBeNull();
    expect(await database.get("traces", "current")).toBeUndefined();
  });

  it("deletes a saved trace without display names and keeps its sources", async () => {
    const workspace = savedWorkspace();
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openTestDatabase();
    const traceRecord = (await database.get("traces", "current")) as {
      trace: { representations: Record<string, unknown>[] };
    };
    delete traceRecord.trace.representations[0].displayName;
    await database.put("traces", traceRecord, "current");

    const restored = await repository.loadWorkspace();

    expect(restored.workspace?.sources).toEqual(workspace.sources);
    expect(restored.workspace?.trace).toBeNull();
    expect(await database.get("traces", "current")).toBeUndefined();
  });

  it("deletes a saved trace using the former text mapping field", async () => {
    const workspace = savedWorkspace();
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openTestDatabase();
    const traceRecord = (await database.get("traces", "current")) as {
      trace: { representations: { content: Record<string, unknown> }[] };
    };
    const textContent = traceRecord.trace.representations[0].content;
    textContent.fragmentMappings = textContent.fragmentTextMappings;
    delete textContent.fragmentTextMappings;
    await database.put("traces", traceRecord, "current");

    const restored = await repository.loadWorkspace();

    expect(restored.workspace?.sources).toEqual(workspace.sources);
    expect(restored.workspace?.trace).toBeNull();
    expect(await database.get("traces", "current")).toBeUndefined();
  });

  it("deletes a saved trace whose optimization steps use the former relation field", async () => {
    // Arrange
    const workspace = savedWorkspace();
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openTestDatabase();
    const storedTraceRecord = (await database.get("traces", "current")) as {
      trace: CompilationTraceDbDto;
    };
    expect(storedTraceRecord.trace.optimizationSteps).toHaveLength(1);
    const [optimizationStep] = storedTraceRecord.trace.optimizationSteps;
    const { changeRelationId, ...legacyStep } = optimizationStep;
    const legacyTrace = {
      ...storedTraceRecord.trace,
      optimizationSteps: [{ ...legacyStep, relationId: changeRelationId }],
    };
    await database.put("traces", { trace: legacyTrace }, "current");

    // Act
    const restored = await new IndexedDbWorkspaceRepository().loadWorkspace();

    // Assert
    expect(restored.workspace).toEqual({ ...workspace, trace: null });
    expect(await database.get("traces", "current")).toBeUndefined();
  });

  it("deletes a trace with the former optimization step format", async () => {
    const workspace = savedWorkspace();
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openTestDatabase();
    const traceRecord = (await database.get("traces", "current")) as {
      trace: { optimizationSteps: Record<string, unknown>[] };
    };
    const optimizationStep = traceRecord.trace.optimizationSteps[0];
    const beforeIds = optimizationStep.beforeRepresentationIds as string[];
    const afterIds = optimizationStep.afterRepresentationIds as string[];
    delete optimizationStep.beforeRepresentationIds;
    delete optimizationStep.afterRepresentationIds;
    Object.assign(optimizationStep, {
      beforeJack: beforeIds[0],
      beforeAst: beforeIds[1],
      afterJack: afterIds[0],
      afterAst: afterIds[1],
    });
    await database.put("traces", traceRecord, "current");

    const restored = await repository.loadWorkspace();

    expect(restored.workspace?.sources).toEqual(workspace.sources);
    expect(restored.workspace?.trace).toBeNull();
    expect(await database.get("traces", "current")).toBeUndefined();
  });

  it("rejects a corrupt project record and preserves its stored contents", async () => {
    // Arrange
    const database = await openTestDatabase();
    const corruptProject = { sources: "broken" };
    await database.put("projects", corruptProject, "current");

    // Act
    const loadError = await new IndexedDbWorkspaceRepository()
      .loadWorkspace()
      .catch((error: unknown) => error);
    const retainedProject = await database.get("projects", "current");

    // Assert
    expect(loadError).toBeInstanceOf(Error);
    expect(retainedProject).toEqual(corruptProject);
  });

  it("restores source files but omits a trace whose relations reference missing fragments", async () => {
    // Arrange
    const workspace = savedWorkspace();
    const repository = new IndexedDbWorkspaceRepository();
    await repository.saveWorkspace(workspace);
    const database = await openTestDatabase();
    const traceRecord = (await database.get("traces", "current")) as {
      trace: { representations: unknown[] };
    };
    traceRecord.trace.representations = [];
    await database.put("traces", traceRecord, "current");

    // Act
    const restored = await repository.loadWorkspace();

    // Assert
    expect(restored.workspace?.sources).toEqual(workspace.sources);
    expect(restored.workspace?.trace).toBeNull();
    expect(await database.get("traces", "current")).toBeUndefined();
  });
});
