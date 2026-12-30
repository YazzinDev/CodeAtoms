// @vitest-environment jsdom
import { waitFor } from "@testing-library/react";
import type { ExampleRepository } from "../../../src/application/ports/ExampleRepository";
import { workspaceAdapters } from "../support/workspaceAdapters";
import { TargetCompiler } from "../../../src/application/model/TargetCompiler";
import { act, useLayoutEffect, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCompilationProject } from "../../../src/presentation/hooks/useCompilationProject";
import type { SavedWorkspace } from "../../../src/application/model/SavedWorkspace";
import type {
  WorkspaceRepository,
  WorkspaceRestoreResult,
} from "../../../src/application/ports/WorkspaceRepository";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { demoTrace } from "../../fixtures/demo/demoTrace";
import responsePayload from "../../fixtures/live-compilation/two-files/response.json";

const compiledExampleTrace = deserializeCompilationTrace(JSON.stringify(responsePayload.trace));

let root: Root;
let container: HTMLDivElement;
let project: ReturnType<typeof useCompilationProject>;
let storedWorkspace: SavedWorkspace | null;
let repository: WorkspaceRepository;
let exampleRepository: ExampleRepository;

function WorkspaceHarness() {
  const compilationProject = useCompilationProject(
    repository,
    workspaceAdapters.compiler,
    exampleRepository,
    [],
  );
  useLayoutEffect(() => {
    project = compilationProject;
  });
  return null;
}

async function renderProject() {
  await act(async () => root.render(<WorkspaceHarness />));
  await waitFor(() => expect(project.isRestoring).toBe(false));
}

function earlierWorkspace(): SavedWorkspace {
  return {
    sources: [{ sourceFileName: "Earlier.jack", sourceCode: "class Earlier {}" }],
    trace: compiledExampleTrace,
    selectedCompiler: TargetCompiler.JACK,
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
  exampleRepository = {
    ...workspaceAdapters.exampleRepository,
    loadExampleTrace: vi.fn(workspaceAdapters.exampleRepository.loadExampleTrace),
  };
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
  it("retains the trace and optimization selection when changing the selected compiler", async () => {
    storedWorkspace = earlierWorkspace();
    storedWorkspace = { ...storedWorkspace, selectedOptimizationRules: ["CONSTANT_FOLDING"] };
    await renderProject();

    await act(async () => project.controls.onSelectCompiler(TargetCompiler.PASCAL));

    expect(project.controls.selectedCompiler).toBe(TargetCompiler.PASCAL);
    expect(project.trace).toBe(compiledExampleTrace);
    expect(project.controls.selectedOptimizationRules).toEqual(["CONSTANT_FOLDING"]);
    expect(storedWorkspace?.selectedCompiler).toBe(TargetCompiler.PASCAL);
    expect(storedWorkspace?.sources).toEqual(earlierWorkspace().sources);
  });

  it("restores the selected compiler after remounting", async () => {
    storedWorkspace = { ...earlierWorkspace(), selectedCompiler: TargetCompiler.PASCAL };

    await renderProject();

    expect(project.controls.selectedCompiler).toBe(TargetCompiler.PASCAL);
    expect(project.trace).toBe(compiledExampleTrace);
  });

  it("rejects Jack files for Pascal without replacing the stored project or trace", async () => {
    storedWorkspace = { ...earlierWorkspace(), selectedCompiler: TargetCompiler.PASCAL };
    const fetchRequest = vi.fn();
    vi.stubGlobal("fetch", fetchRequest);
    await renderProject();

    await act(async () => project.controls.onCompileFiles([new File(["class X {}"], "X.jack")]));

    expect(project.messages.errorMessage).toBe("Choose one Pascal file (.pas).");
    expect(project.trace).toBe(compiledExampleTrace);
    expect(storedWorkspace?.sources).toEqual(earlierWorkspace().sources);
    expect(fetchRequest).not.toHaveBeenCalled();
  });

  it("rejects multiple Pascal programs before sending a compilation request", async () => {
    storedWorkspace = { ...earlierWorkspace(), selectedCompiler: TargetCompiler.PASCAL };
    const fetchRequest = vi.fn();
    vi.stubGlobal("fetch", fetchRequest);
    await renderProject();

    await act(async () =>
      project.controls.onCompileFiles([new File([], "one.pas"), new File([], "two.pas")]),
    );

    expect(project.messages.errorMessage).toBe("Choose one Pascal file (.pas).");
    expect(project.trace).toBe(compiledExampleTrace);
    expect(fetchRequest).not.toHaveBeenCalled();
  });

  it("keeps the previous trace when Pascal compilation returns diagnostics", async () => {
    storedWorkspace = { ...earlierWorkspace(), selectedCompiler: TargetCompiler.PASCAL };
    const diagnostics = [{ code: "SYNTAX_ERROR", message: "Invalid Pascal." }];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ diagnostics }), { status: 400 })),
    );
    const sourceFile = new File(["program broken"], "broken.pas");
    Object.defineProperty(sourceFile, "text", { value: async () => "program broken" });
    await renderProject();

    await act(async () => project.controls.onCompileFiles([sourceFile]));

    expect(project.messages.diagnostics).toEqual(diagnostics);
    expect(project.trace).toBe(compiledExampleTrace);
    expect(storedWorkspace?.sources).toEqual([
      { sourceFileName: "broken.pas", sourceCode: "program broken" },
    ]);
  });

  it("does not apply Jack optimizations to retained Pascal sources", async () => {
    storedWorkspace = {
      ...earlierWorkspace(),
      sources: [{ sourceFileName: "example.pas", sourceCode: "program example; begin end." }],
    };
    const fetchRequest = vi.fn();
    vi.stubGlobal("fetch", fetchRequest);
    await renderProject();

    await act(async () => project.controls.onApplyOptimizationRules());

    expect(project.controls.canApplyOptimizationRules).toBe(false);
    expect(fetchRequest).not.toHaveBeenCalled();
  });

  it("does not apply Jack optimizations when a retained source has a different extension", async () => {
    storedWorkspace = {
      ...earlierWorkspace(),
      sources: [
        { sourceFileName: "Main.jack", sourceCode: "class Main {}" },
        { sourceFileName: "example.pas", sourceCode: "program example; begin end." },
      ],
    };
    const fetchRequest = vi.fn();
    vi.stubGlobal("fetch", fetchRequest);
    await renderProject();

    await act(async () => project.controls.onApplyOptimizationRules());

    expect(project.controls.canApplyOptimizationRules).toBe(false);
    expect(fetchRequest).not.toHaveBeenCalled();
  });

  it("allows optimization of Jack files with uppercase extensions", async () => {
    storedWorkspace = {
      ...earlierWorkspace(),
      sources: [{ sourceFileName: "Main.JACK", sourceCode: "class Main {}" }],
    };

    await renderProject();

    expect(project.controls.canApplyOptimizationRules).toBe(true);
  });

  it("cancels an in-flight compilation when the selected compiler changes", async () => {
    let finishResponse!: (response: Response) => void;
    const fetchRequest = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finishResponse = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchRequest);
    await renderProject();
    const sourceFile = new File(["class New {}"], "New.jack");
    const displayedTrace = project.trace;
    Object.defineProperty(sourceFile, "text", { value: async () => "class New {}" });
    let compilation!: Promise<void>;
    await act(async () => {
      compilation = project.controls.onCompileFiles([sourceFile]);
    });

    await act(async () => project.controls.onSelectCompiler(TargetCompiler.PASCAL));
    await act(async () => {
      finishResponse(new Response(JSON.stringify(responsePayload)));
      await compilation;
    });

    expect(project.controls.selectedCompiler).toBe(TargetCompiler.PASCAL);
    expect(project.trace).toBe(displayedTrace);
    expect(project.status.busyMessage).toBeNull();
    expect(
      (fetchRequest.mock.calls[0] as unknown as [string, RequestInit])[1].signal?.aborted,
    ).toBe(true);
  });

  it("saves new source files with the last successful trace when compilation fails", async () => {
    // Arrange
    storedWorkspace = earlierWorkspace();
    const sourceFile = rejectedSourceFile();
    await renderProject();

    // Act
    await act(async () => project.controls.onCompileFiles([sourceFile]));

    // Assert
    expect(project.messages.diagnostics).toEqual([
      { code: "INVALID_SOURCE", message: "Invalid source." },
    ]);
    expect(storedWorkspace?.sources).toEqual([
      { sourceFileName: "Broken.jack", sourceCode: "class Broken {" },
    ]);
    expect(storedWorkspace?.trace).toBe(compiledExampleTrace);
  });

  it("restores the retained trace and submitted sources after a failed compilation and remount", async () => {
    // Arrange
    storedWorkspace = earlierWorkspace();
    const sourceFile = rejectedSourceFile();
    await renderProject();
    await act(async () => project.controls.onCompileFiles([sourceFile]));

    // Act
    await act(async () => root.unmount());
    root = createRoot(container);
    await renderProject();

    // Assert
    expect(project.controls.canApplyOptimizationRules).toBe(true);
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
    expect(exampleRepository.loadExampleTrace).not.toHaveBeenCalled();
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
    await waitFor(() => expect(project.isRestoring).toBe(false));
    expect(exampleRepository.loadExampleTrace).toHaveBeenCalledExactlyOnceWith("jack-add-one");
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("loads only the saved example when a workspace refers to its bundled trace", async () => {
    // Arrange
    storedWorkspace = {
      ...earlierWorkspace(),
      exampleId: "pascal-hello",
      selectedCompiler: TargetCompiler.PASCAL,
      trace: null,
    };

    // Act
    await renderProject();

    // Assert
    expect(exampleRepository.loadExampleTrace).toHaveBeenCalledExactlyOnceWith("pascal-hello");
    expect(project.trace?.representations[0].sources).toEqual(["Hello.pas"]);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("shows the default example when the restored project has no valid trace", async () => {
    storedWorkspace = { ...earlierWorkspace(), trace: null };

    await renderProject();

    expect(project.selectedExampleId).toBe("jack-add-one");
    expect(
      project.trace?.representations.map((representation) => representation.displayName),
    ).toEqual(["Jack", "AST", "VM"]);
    expect(project.controls.canApplyOptimizationRules).toBe(true);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("replaces a legacy example trace while retaining sources from a failed upload", async () => {
    const sources = earlierWorkspace().sources;
    storedWorkspace = { ...earlierWorkspace(), trace: demoTrace };

    await renderProject();

    expect(project.selectedExampleId).toBe("jack-array-assignment");
    expect(project.trace?.representations[0].sources).toEqual(["Update.jack"]);
    expect(
      project.trace?.representations.map((representation) => representation.displayName),
    ).toEqual(["Jack", "AST", "VM"]);
    await act(async () => project.controls.onSelectOptimizationRules(["CONSTANT_FOLDING"]));
    expect(storedWorkspace?.sources).toEqual(sources);
  });

  it("restores sources, trace and selected rules without compiling", async () => {
    // Arrange
    const sources = compiledExampleTrace.representations
      .filter((representation) => representation.displayName === "Jack")
      .map((representation) => ({
        sourceFileName: representation.sources[0],
        sourceCode: "text" in representation.content ? representation.content.text : "",
      }));
    storedWorkspace = {
      sources,
      trace: compiledExampleTrace,
      selectedCompiler: TargetCompiler.JACK,
      selectedOptimizationRules: ["CONSTANT_FOLDING"],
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
    expect(project.controls.canApplyOptimizationRules).toBe(true);
    expect(project.trace).toBe(compiledExampleTrace);
    expect(project.controls.selectedOptimizationRules).toEqual(["CONSTANT_FOLDING"]);
    expect(fetchRequest).not.toHaveBeenCalled();
    expect(exampleRepository.loadExampleTrace).not.toHaveBeenCalled();
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });

  it("keeps automatic saving paused after restoration fails", async () => {
    // Arrange
    repository.loadWorkspace = vi.fn().mockRejectedValue(new Error("Storage unavailable"));
    await renderProject();

    // Act
    await act(async () => project.controls.onSelectOptimizationRules([]));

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
    await renderProject();
    await act(async () => project.controls.onSelectOptimizationRules([]));

    // Act
    await act(async () => project.controls.onSelectOptimizationRules(["CONSTANT_FOLDING"]));

    // Assert
    expect(repository.saveWorkspace).toHaveBeenCalledTimes(2);
    expect(repository.saveWorkspace).toHaveBeenLastCalledWith(
      expect.objectContaining({
        selectedOptimizationRules: ["CONSTANT_FOLDING"],
      }),
    );
  });
});

describe("Loading examples", () => {
  it("keeps the latest selection when an earlier download finishes last", async () => {
    // Arrange
    storedWorkspace = earlierWorkspace();
    let finishDownload!: (trace: typeof demoTrace) => void;
    const pending = new Promise<typeof demoTrace>((resolve) => {
      finishDownload = resolve;
    });
    vi.mocked(exampleRepository.loadExampleTrace).mockReturnValueOnce(pending);
    await renderProject();
    act(() => project.selectExample("jack-array-assignment"));
    expect(project.trace).toBe(compiledExampleTrace);
    expect(project.controls.isBusy).toBe(true);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();

    // Act
    act(() => project.selectExample("pascal-hello"));
    await waitFor(() => expect(project.selectedExampleId).toBe("pascal-hello"));
    await act(async () => finishDownload(demoTrace));

    // Assert
    expect(project.trace?.representations[0].sources).toEqual(["Hello.pas"]);
    expect(project.controls.selectedCompiler).toBe(TargetCompiler.PASCAL);
    expect(project.controls.isBusy).toBe(false);
    expect(storedWorkspace?.exampleId).toBe("pascal-hello");
    expect(storedWorkspace?.trace).toBeNull();
    expect(repository.saveWorkspace).toHaveBeenCalledTimes(1);
  });

  it("preserves the current project when a selected example fails to load", async () => {
    // Arrange
    storedWorkspace = earlierWorkspace();
    vi.mocked(exampleRepository.loadExampleTrace).mockRejectedValueOnce(new Error("Offline"));
    await renderProject();

    // Act
    await act(async () => project.selectExample("pascal-hello"));

    // Assert
    expect(project.messages.errorMessage).toContain("Hello, world");
    expect(project.controls.isBusy).toBe(false);
    expect(project.controls.selectedCompiler).toBe(TargetCompiler.JACK);
    expect(project.trace).toBe(compiledExampleTrace);
    expect(repository.saveWorkspace).not.toHaveBeenCalled();
  });
});
