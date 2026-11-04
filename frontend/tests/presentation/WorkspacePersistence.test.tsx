// @vitest-environment jsdom
import { act, useLayoutEffect, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCompilationProject } from "../../src/presentation/hooks/useCompilationProject";
import type { SavedWorkspace } from "../../src/application/model/SavedWorkspace";
import type {
  WorkspaceRepository,
  WorkspaceRestoreResult,
} from "../../src/application/ports/WorkspaceRepository";
import { Stage } from "../../src/domain/model/representation/Stage";
import { compiledExampleTrace } from "../../src/infrastructure/demo/compiledExampleTrace";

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

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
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
  it("retains the previous trace when a new source project fails to compile", async () => {
    const earlierSources = [{ sourceFileName: "Earlier.jack", sourceCode: "class Earlier {}" }];
    storedWorkspace = {
      sources: earlierSources,
      trace: compiledExampleTrace,
      selectedOptimizationRules: [],
    };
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
    await act(async () => root.render(<WorkspaceHarness />));
    const sourceFile = new File(["class Broken {"], "Broken.jack");
    Object.defineProperty(sourceFile, "text", { value: async () => "class Broken {" });
    await act(async () => project.compileJackFiles([sourceFile]));
    expect(project.diagnostics).toEqual([{ code: "INVALID_SOURCE", message: "Invalid source." }]);
    expect(storedWorkspace?.sources[0].sourceFileName).toBe("Broken.jack");
    expect(storedWorkspace?.trace).toBe(compiledExampleTrace);
    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<WorkspaceHarness />));
    expect(project.currentSourceCount).toBe(1);
    expect(project.trace).toBe(compiledExampleTrace);
  });

  it("waits for restoration without writing the default example", async () => {
    let finishRestore!: (result: WorkspaceRestoreResult) => void;
    repository.loadWorkspace = vi.fn(
      () =>
        new Promise<WorkspaceRestoreResult>((resolve) => {
          finishRestore = resolve;
        }),
    );
    await act(async () => root.render(<WorkspaceHarness />));
    expect(project.isRestoring).toBe(true);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
    await act(async () => finishRestore({ workspace: null }));
    expect(project.isRestoring).toBe(false);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("restores sources, trace and selected rules without compiling", async () => {
    const sources = compiledExampleTrace.representations
      .filter((representation) => representation.stage === Stage.JACK)
      .map((representation) => ({
        sourceFileName: representation.sourceFile!,
        sourceCode: "text" in representation.content ? representation.content.text : "",
      }));
    storedWorkspace = {
      sources,
      trace: compiledExampleTrace,
      selectedOptimizationRules: [],
    };
    const fetchRequest = vi.fn();
    vi.stubGlobal("fetch", fetchRequest);
    await act(async () =>
      root.render(
        <StrictMode>
          <WorkspaceHarness />
        </StrictMode>,
      ),
    );
    expect(project.currentSourceCount).toBe(sources.length);
    expect(project.trace).toBe(compiledExampleTrace);
    expect(project.selectedOptimizationRules).toEqual([]);
    expect(fetchRequest).not.toHaveBeenCalled();
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("keeps automatic saving paused after restoration fails", async () => {
    repository.loadWorkspace = vi.fn().mockRejectedValue(new Error("Storage unavailable"));
    await act(async () => root.render(<WorkspaceHarness />));
    await act(async () => project.setSelectedOptimizationRules([]));
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("allows the next change to save after a failed write", async () => {
    repository.saveWorkspace = vi
      .fn()
      .mockRejectedValueOnce(new Error("Quota exceeded"))
      .mockResolvedValue(undefined);
    await act(async () => root.render(<WorkspaceHarness />));
    await act(async () => project.setSelectedOptimizationRules([]));
    await act(async () => project.setSelectedOptimizationRules(["CONSTANT_FOLDING"]));
    expect(repository.saveWorkspace).toHaveBeenCalledTimes(2);
  });
});
