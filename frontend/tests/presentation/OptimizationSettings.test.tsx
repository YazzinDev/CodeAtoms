// @vitest-environment jsdom
import { act, useLayoutEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCompilationProject } from "../../src/presentation/hooks/useCompilationProject";
import { OptimizationSettingsDropdown } from "../../src/presentation/components/molecules/OptimizationSettingsDropdown";
import { compiledExampleTrace } from "../../src/infrastructure/demo/compiledExampleTrace";
import responsePayload from "../fixtures/live-compilation/two-files/response.json";
import type { WorkspaceRepository } from "../../src/application/ports/WorkspaceRepository";

const workspaceRepository: WorkspaceRepository = {
  loadWorkspace: async () => ({ workspace: null, warning: null }),
  saveWorkspace: async () => {},
  clearWorkspace: async () => {},
};

let project: ReturnType<typeof useCompilationProject>;
let container: HTMLDivElement;
let root: Root;
let fetchRequest: ReturnType<typeof vi.fn>;

function ProjectHarness() {
  const compilationProject = useCompilationProject(workspaceRepository);
  useLayoutEffect(() => {
    project = compilationProject;
  });
  return (
    <OptimizationSettingsDropdown
      selectedOptimizationRules={compilationProject.selectedOptimizationRules}
      onSelectOptimizationRules={compilationProject.setSelectedOptimizationRules}
      currentSourceCount={compilationProject.currentSourceCount}
      isCompiling={compilationProject.busyMessage !== null}
      onApplyOptimizationRules={compilationProject.applyOptimizationRules}
    />
  );
}

function sourceFile(name: string): File {
  const source = new File(["class Example {}"], name);
  Object.defineProperty(source, "text", { value: async () => "class Example {}" });
  return source;
}

function successfulResponse(): Response {
  return new Response(JSON.stringify(responsePayload));
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  fetchRequest = vi.fn().mockImplementation(async () => successfulResponse());
  vi.stubGlobal("fetch", fetchRequest);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<ProjectHarness />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("Optimization settings and explicit project compilation", () => {
  it("uses the thesis labels and disables Apply for examples", () => {
    expect([...container.querySelectorAll("label")].map((label) => label.textContent)).toEqual([
      "Constant Folding",
      "Constant Propagation",
      "Dead Code Elimination",
      "Dead Assignment Elimination",
    ]);
    expect(container.querySelector("button")?.disabled).toBe(true);
    expect([...container.querySelectorAll("input")].every((checkbox) => checkbox.checked)).toBe(
      true,
    );
  });

  it("toggles without a request and applies the selected rules to all retained files", async () => {
    await act(async () =>
      project.compileJackFiles([sourceFile("Main.jack"), sourceFile("Helper.jack")]),
    );
    expect(fetchRequest).toHaveBeenCalledTimes(1);
    expect(container.querySelector("button")?.textContent).toBe("Apply");
    await act(async () => container.querySelector("input")!.click());
    expect(fetchRequest).toHaveBeenCalledTimes(1);
    const dropdown = container.querySelector("details")!;
    await act(async () => container.querySelector("summary")!.click());
    await act(async () => container.querySelector("button")!.click());
    expect(dropdown.open).toBe(false);
    expect(document.activeElement).toBe(container.querySelector("summary"));
    const submittedBody = JSON.parse(fetchRequest.mock.calls[1][1].body);
    expect(
      submittedBody.sources.map((source: { sourceFileName: string }) => source.sourceFileName),
    ).toEqual(["Main.jack", "Helper.jack"]);
    expect(submittedBody.enabledOptimizationRules).not.toContain("CONSTANT_FOLDING");
    expect(submittedBody.enabledOptimizationRules).toHaveLength(3);
  });

  it("compiles newly opened files with the draft selection including an empty selection", async () => {
    for (const checkbox of container.querySelectorAll("input")) {
      await act(async () => checkbox.click());
    }
    expect(fetchRequest).not.toHaveBeenCalled();
    await act(async () => project.compileJackFiles([sourceFile("Example.jack")]));
    expect(JSON.parse(fetchRequest.mock.calls[0][1].body).enabledOptimizationRules).toEqual([]);
    expect(container.querySelector("button")?.textContent).toBe("Apply");
  });

  it("keeps the successful trace and pending draft after a failed Apply", async () => {
    await act(async () => project.compileJackFiles([sourceFile("Example.jack")]));
    const successfulTrace = project.trace;
    await act(async () => container.querySelector("input")!.click());
    fetchRequest.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ diagnostics: [{ code: "INVALID_SOURCE", message: "Invalid source." }] }),
        { status: 422 },
      ),
    );
    await act(async () => project.applyOptimizationRules());
    expect(project.trace).toBe(successfulTrace);
    expect(project.selectedOptimizationRules).not.toContain("CONSTANT_FOLDING");
    expect(project.diagnostics).toHaveLength(1);
    expect(project.currentSourceCount).toBe(1);
  });

  it("discards obsolete responses and clears project sources when showing an example", async () => {
    await act(async () => project.compileJackFiles([sourceFile("Example.jack")]));
    let resolveCompilation!: (response: Response) => void;
    fetchRequest.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveCompilation = resolve;
        }),
    );
    let applying!: Promise<void>;
    await act(async () => {
      applying = project.applyOptimizationRules();
    });
    const requestSignal: AbortSignal = fetchRequest.mock.calls[1][1].signal;
    await act(async () => project.displayTrace(compiledExampleTrace));
    expect(requestSignal.aborted).toBe(true);
    await act(async () => {
      resolveCompilation(successfulResponse());
      await applying;
    });
    expect(project.trace).toBe(compiledExampleTrace);
    expect(project.currentSourceCount).toBe(0);
    expect(container.querySelector("button")?.disabled).toBe(true);
  });

  it("keeps the submitted selection fixed while checkboxes change during compilation", async () => {
    await act(async () => project.compileJackFiles([sourceFile("Example.jack")]));
    let resolveCompilation!: (response: Response) => void;
    fetchRequest.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveCompilation = resolve;
        }),
    );
    let applying!: Promise<void>;
    await act(async () => {
      applying = project.applyOptimizationRules();
    });
    await act(async () => container.querySelector("input")!.click());
    await act(async () => {
      resolveCompilation(successfulResponse());
      await applying;
    });
    expect(project.selectedOptimizationRules).not.toContain("CONSTANT_FOLDING");
    expect(JSON.parse(fetchRequest.mock.calls[1][1].body).enabledOptimizationRules).toHaveLength(4);
  });

  it("keeps the menu over the viewers until the new trace is ready", async () => {
    await act(async () => project.compileJackFiles([sourceFile("Example.jack")]));
    const previousTrace = project.trace;
    await act(async () => container.querySelector("summary")!.click());
    let resolveCompilation!: (response: Response) => void;
    fetchRequest.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveCompilation = resolve;
        }),
    );
    await act(async () => container.querySelector("button")!.click());
    expect(container.querySelector("details")!.open).toBe(true);
    expect(container.querySelector("button")!.disabled).toBe(true);
    expect(project.trace).toBe(previousTrace);

    await act(async () => {
      resolveCompilation(successfulResponse());
    });
    expect(project.trace).not.toBe(previousTrace);
    expect(container.querySelector("details")!.open).toBe(false);
    expect(document.activeElement).toBe(container.querySelector("summary"));
  });

  it("closes with Escape and returns focus to the dropdown trigger", async () => {
    const dropdown = container.querySelector("details")!;
    await act(async () => container.querySelector("summary")!.click());
    const checkbox = container.querySelector("input")!;
    checkbox.focus();
    await act(async () => {
      checkbox.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(dropdown.open).toBe(false);
    expect(document.activeElement).toBe(container.querySelector("summary"));
  });
});
