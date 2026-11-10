// @vitest-environment jsdom
import { act, useLayoutEffect, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCompilationProject } from "../../../src/presentation/hooks/useCompilationProject";
import type { SavedWorkspace } from "../../../src/application/model/SavedWorkspace";
import type {
  WorkspaceRepository,
  WorkspaceRestoreResult,
} from "../../../src/application/ports/WorkspaceRepository";
import { JackStage } from "../../../src/domain/model/representation/JackStage";
import { compiledExampleTrace } from "../../../src/infrastructure/demo/compiledExampleTrace";

let root: Root;
let container: HTMLDivElement;
let project: ReturnType<typeof useCompilationProject>;
let storedWorkspace: SavedWorkspace | null;
let repository: WorkspaceRepository;

function WorkspaceHarness() {
  const compilationProject = useCompilationProject(repository);
  useLayoutEffect(() => {
    project = compilationProject;
  });
  return null;
}

function earlierWorkspace(): SavedWorkspace {
  return {
    sources: [{ sourceFileName: "Earlier.jack", sourceCode: "class Earlier {}" }],
    trace: compiledExampleTrace,
    selectedOptimizationRules: [],
  };
}

function rejectedSourceFile(): File {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          diagnostics: [{ code: "INVALID_SOURCE", message: "Invalid source." }],
        }),
        { status: 422 },
      ),
    ),
  );
  const sourceFile = new File(["class Broken {"], "Broken.jack");
  Object.defineProperty(sourceFile, "text", { value: async () => "class Broken {" });
  return sourceFile;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  storedWorkspace = null;
  repository = {
    loadWorkspace: vi.fn(
      async () => ({ workspace: storedWorkspace }),
    ),
    saveWorkspace: vi.fn(async (workspace: SavedWorkspace) => {
      storedWorkspace = workspace;
    }),
  };
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

describe("Workspace restoration and saving", () => {
  it("saves new source files with the last successful trace when compilation fails", async () => {
    // Arrange
    storedWorkspace = earlierWorkspace();
    const sourceFile = rejectedSourceFile();
    await act(async () => root.render(<WorkspaceHarness />));

    // Act
    await act(async () => project.compileJackFiles([sourceFile]));

    // Assert
    expect(project.diagnostics).toEqual([{ code: "INVALID_SOURCE", message: "Invalid source." }]);
    expect(storedWorkspace?.sources).toEqual([
      { sourceFileName: "Broken.jack", sourceCode: "class Broken {" },
    ]);
    expect(storedWorkspace?.trace).toBe(compiledExampleTrace);
  });

  it("restores the retained trace and submitted sources after a failed compilation and remount", async () => {
    // Arrange
    storedWorkspace = earlierWorkspace();
    const sourceFile = rejectedSourceFile();
    await act(async () => root.render(<WorkspaceHarness />));
    await act(async () => project.compileJackFiles([sourceFile]));

    // Act
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<WorkspaceHarness />));

    // Assert
    expect(project.currentSourceCount).toBe(1);
    expect(project.trace).toBe(compiledExampleTrace);
    expect(storedWorkspace?.sources).toEqual([
      { sourceFileName: "Broken.jack", sourceCode: "class Broken {" },
    ]);
  });

  it("keeps workspace restoration pending without saving the default example", async () => {
    // Arrange
    repository.loadWorkspace = vi.fn(() => new Promise<WorkspaceRestoreResult>(() => {}));

    // Act
    await act(async () => root.render(<WorkspaceHarness />));

    // Assert
    expect(project.isRestoring).toBe(true);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("finishes an empty workspace restoration without saving the default example", async () => {
    // Arrange
    let finishRestore!: (result: WorkspaceRestoreResult) => void;
    repository.loadWorkspace = vi.fn(
      () =>
        new Promise<WorkspaceRestoreResult>((resolve) => {
          finishRestore = resolve;
        }),
    );
    await act(async () => root.render(<WorkspaceHarness />));

    // Act
    await act(async () => finishRestore({ workspace: null }));

    // Assert
    expect(project.isRestoring).toBe(false);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("shows the default example when the restored project has no valid trace", async () => {
    storedWorkspace = { ...earlierWorkspace(), trace: null };

    await act(async () => root.render(<WorkspaceHarness />));

    expect(project.trace).toBe(compiledExampleTrace);
    expect(project.currentSourceCount).toBe(1);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("restores sources, trace and selected rules without compiling", async () => {
    // Arrange
    const sources = compiledExampleTrace.representations
      .filter((representation) => representation.stage === JackStage.JACK)
      .map((representation) => ({
        sourceFileName: representation.sources[0],
        sourceCode: "text" in representation.content ? representation.content.text : "",
      }));
    storedWorkspace = {
      sources,
      trace: compiledExampleTrace,
      selectedOptimizationRules: [],
    };
    const fetchRequest = vi.fn();
    vi.stubGlobal("fetch", fetchRequest);

    // Act
    await act(async () =>
      root.render(
        <StrictMode>
          <WorkspaceHarness />
        </StrictMode>,
      ),
    );

    // Assert
    expect(project.currentSourceCount).toBe(sources.length);
    expect(project.trace).toBe(compiledExampleTrace);
    expect(project.selectedOptimizationRules).toEqual([]);
    expect(fetchRequest).not.toHaveBeenCalled();
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("keeps automatic saving paused after restoration fails", async () => {
    // Arrange
    repository.loadWorkspace = vi.fn().mockRejectedValue(new Error("Storage unavailable"));
    await act(async () => root.render(<WorkspaceHarness />));

    // Act
    await act(async () => project.setSelectedOptimizationRules([]));

    // Assert
    expect(project.isRestoring).toBe(false);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("allows the next change to save after a failed write", async () => {
    // Arrange
    repository.saveWorkspace = vi
      .fn()
      .mockRejectedValueOnce(new Error("Quota exceeded"))
      .mockResolvedValue(undefined);
    await act(async () => root.render(<WorkspaceHarness />));
    await act(async () => project.setSelectedOptimizationRules([]));

    // Act
    await act(async () => project.setSelectedOptimizationRules(["CONSTANT_FOLDING"]));

    // Assert
    expect(repository.saveWorkspace).toHaveBeenCalledTimes(2);
    expect(repository.saveWorkspace).toHaveBeenLastCalledWith(
      expect.objectContaining({
        selectedOptimizationRules: ["CONSTANT_FOLDING"],
      }),
    );
  });
});
