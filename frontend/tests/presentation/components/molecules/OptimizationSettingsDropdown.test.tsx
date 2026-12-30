// @vitest-environment jsdom
import { workspaceAdapters } from "../../support/workspaceAdapters";
import { useLayoutEffect } from "react";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceRepository } from "../../../../src/application/ports/WorkspaceRepository";
import { useCompilationProject } from "../../../../src/presentation/hooks/useCompilationProject";
import { OptimizationSettingsDropdown } from "../../../../src/presentation/components/molecules/OptimizationSettingsDropdown";
import responsePayload from "../../../fixtures/live-compilation/two-files/response.json";
import { TARGET_COMPILERS } from "../../../../src/application/model/TargetCompiler";
import { OptimizationRule } from "../../../../src/domain/model/compilation/OptimizationStep";

function sourceFile(name: string): File {
  const source = new File(["class Example {}"], name);
  Object.defineProperty(source, "text", { value: async () => "class Example {}" });
  return source;
}

function successfulResponse(): Response {
  return new Response(JSON.stringify(responsePayload));
}

function pendingResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((resolveResponse) => {
    resolve = resolveResponse;
  });
  return { promise, resolve };
}

async function renderSettings() {
  const workspaceRepository: WorkspaceRepository = {
    loadWorkspace: async () => ({ workspace: null }),
    saveWorkspace: async () => {},
  };
  let project!: ReturnType<typeof useCompilationProject>;
  const fetchRequest = vi.fn().mockImplementation(async () => successfulResponse());
  vi.stubGlobal("fetch", fetchRequest);
  function ProjectHarness() {
    const compilationProject = useCompilationProject(
      workspaceRepository,
      workspaceAdapters.compiler,
      workspaceAdapters.exampleRepository,
      [],
    );
    const { controls } = compilationProject;
    useLayoutEffect(() => {
      project = compilationProject;
    });
    return (
      <OptimizationSettingsDropdown
        supportedOptimizations={TARGET_COMPILERS[controls.selectedCompiler].supportedOptimizations}
        selectedOptimizationRules={controls.selectedOptimizationRules}
        onSelectOptimizationRules={controls.onSelectOptimizationRules}
        canApplyOptimizationRules={controls.canApplyOptimizationRules}
        isBusy={controls.isBusy}
        onApplyOptimizationRules={controls.onApplyOptimizationRules}
      />
    );
  }
  const view = render(<ProjectHarness />);
  await waitFor(() => expect(project.isRestoring).toBe(false));
  const trigger = view.getByRole("button", { name: "Optimizations" });
  fireEvent.click(trigger);
  return {
    ...view,
    trigger,
    fetchRequest,
    get project() {
      return project;
    },
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Optimization settings and explicit project compilation", () => {
  it("only offers optimization rules supported by the selected compiler", () => {
    const view = render(
      <OptimizationSettingsDropdown
        supportedOptimizations={[
          OptimizationRule.CONSTANT_PROPAGATION,
          OptimizationRule.CONSTANT_FOLDING,
        ]}
        selectedOptimizationRules={[OptimizationRule.CONSTANT_FOLDING]}
        canApplyOptimizationRules
        isBusy={false}
        onSelectOptimizationRules={vi.fn()}
        onApplyOptimizationRules={vi.fn()}
      />,
    );

    fireEvent.click(view.getByRole("button", { name: "Optimizations" }));

    expect(view.getAllByRole("checkbox")).toHaveLength(2);
    expect(
      (view.getByRole("checkbox", { name: "Constant Folding" }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(
      (view.getByRole("checkbox", { name: "Constant Propagation" }) as HTMLInputElement).checked,
    ).toBe(false);
  });

  it("shows all rules unchecked and allows recompiling the start example", async () => {
    // Arrange
    const expectedLabels = [
      "Constant Folding",
      "Constant Propagation",
      "Unreachable Code Elimination",
      "Dead Assignment Elimination",
      "Unused Variable Elimination",
    ];

    // Act
    const view = await renderSettings();

    // Assert
    expect(view.getAllByRole("checkbox")).toHaveLength(expectedLabels.length);
    for (const label of expectedLabels) {
      expect((view.getByRole("checkbox", { name: label }) as HTMLInputElement).checked).toBe(false);
    }
    expect((view.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps checkbox changes as a draft without submitting a request", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () =>
      view.project.controls.onCompileFiles([sourceFile("Main.jack"), sourceFile("Helper.jack")]),
    );
    view.fetchRequest.mockClear();

    // Act
    fireEvent.click(view.getByRole("checkbox", { name: "Constant Folding" }));

    // Assert
    expect(view.fetchRequest).not.toHaveBeenCalled();
    expect(view.project.controls.selectedOptimizationRules).toEqual(["CONSTANT_FOLDING"]);
  });

  it("applies the draft rules to every retained file and restores trigger focus", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () =>
      view.project.controls.onCompileFiles([sourceFile("Main.jack"), sourceFile("Helper.jack")]),
    );
    fireEvent.click(view.getByRole("checkbox", { name: "Unreachable Code Elimination" }));
    view.fetchRequest.mockClear();

    // Act
    await act(async () => fireEvent.click(view.getByRole("button", { name: "Apply" })));

    // Assert
    expect(view.fetchRequest).toHaveBeenCalledTimes(1);
    const submittedBody = JSON.parse(view.fetchRequest.mock.calls[0][1].body);
    expect(
      submittedBody.sources.map((source: { sourceFileName: string }) => source.sourceFileName),
    ).toEqual(["Main.jack", "Helper.jack"]);
    expect(submittedBody.enabledOptimizationRules).toEqual(["UNREACHABLE_CODE_ELIMINATION"]);
    expect(view.project.controls.selectedOptimizationRules).toEqual(
      submittedBody.enabledOptimizationRules,
    );
    expect(view.trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(view.trigger);
  });

  it("compiles newly opened files without optimizations by default", async () => {
    // Arrange
    const view = await renderSettings();

    // Act
    await act(async () => view.project.controls.onCompileFiles([sourceFile("Example.jack")]));

    // Assert
    expect(view.fetchRequest).toHaveBeenCalledTimes(1);
    expect(JSON.parse(view.fetchRequest.mock.calls[0][1].body).enabledOptimizationRules).toEqual(
      [],
    );
  });

  it("keeps the successful trace and pending draft after a failed Apply", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () => view.project.controls.onCompileFiles([sourceFile("Example.jack")]));
    const successfulTrace = view.project.trace;
    fireEvent.click(view.getByRole("checkbox", { name: "Constant Folding" }));
    const diagnostics = [{ code: "INVALID_SOURCE", message: "Invalid source." }];
    view.fetchRequest.mockResolvedValueOnce(
      new Response(JSON.stringify({ diagnostics }), { status: 422 }),
    );

    // Act
    await act(async () => view.project.controls.onApplyOptimizationRules());

    // Assert
    expect(view.project.trace).toBe(successfulTrace);
    expect(view.project.controls.selectedOptimizationRules).toEqual(["CONSTANT_FOLDING"]);
    expect(view.project.messages.diagnostics).toEqual(diagnostics);
    expect(view.project.controls.canApplyOptimizationRules).toBe(true);
  });

  it("discards obsolete responses and uses the selected example's sources", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () => view.project.controls.onCompileFiles([sourceFile("Example.jack")]));
    const pending = pendingResponse();
    view.fetchRequest.mockReturnValueOnce(pending.promise);
    let applying!: Promise<void>;
    await act(async () => {
      applying = view.project.controls.onApplyOptimizationRules();
    });
    const requestSignal: AbortSignal = view.fetchRequest.mock.calls[1][1].signal;

    // Act
    act(() => view.project.selectExample("jack-add-one"));
    await act(async () => {
      pending.resolve(successfulResponse());
      await applying;
    });

    // Assert
    expect(requestSignal.aborted).toBe(true);
    expect(view.project.selectedExampleId).toBe("jack-add-one");
    expect(view.project.trace?.representations[0].sources).toEqual(["AddOne.jack"]);
    await act(async () => view.project.controls.onApplyOptimizationRules());
    const submittedBody = JSON.parse(view.fetchRequest.mock.calls[2][1].body);
    expect(submittedBody.sources).toEqual([
      { sourceFileName: "AddOne.jack", sourceCode: expect.stringContaining("return n + 1;") },
    ]);
  });

  it("keeps submitted rules fixed while the draft changes during compilation", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () => view.project.controls.onCompileFiles([sourceFile("Example.jack")]));
    fireEvent.click(view.getByRole("checkbox", { name: "Constant Folding" }));
    const pending = pendingResponse();
    view.fetchRequest.mockReturnValueOnce(pending.promise);
    let applying!: Promise<void>;
    await act(async () => {
      applying = view.project.controls.onApplyOptimizationRules();
    });

    // Act
    fireEvent.click(view.getByRole("checkbox", { name: "Constant Folding" }));
    await act(async () => {
      pending.resolve(successfulResponse());
      await applying;
    });

    // Assert
    expect(view.project.controls.selectedOptimizationRules).toEqual([]);
    expect(JSON.parse(view.fetchRequest.mock.calls[1][1].body).enabledOptimizationRules).toEqual([
      "CONSTANT_FOLDING",
    ]);
  });

  it("keeps the menu and trace visible while compilation is pending", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () => view.project.controls.onCompileFiles([sourceFile("Example.jack")]));
    const displayedTrace = view.project.trace;
    const pending = pendingResponse();
    view.fetchRequest.mockReturnValueOnce(pending.promise);

    // Act
    await act(async () => fireEvent.click(view.getByRole("button", { name: "Apply" })));

    // Assert
    expect(view.trigger.getAttribute("aria-expanded")).toBe("true");
    expect((view.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
    expect(view.project.trace).toBe(displayedTrace);
  });

  it("replaces the trace and closes the menu after pending compilation completes", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () => view.project.controls.onCompileFiles([sourceFile("Example.jack")]));
    const displayedTrace = view.project.trace;
    const pending = pendingResponse();
    view.fetchRequest.mockReturnValueOnce(pending.promise);
    await act(async () => fireEvent.click(view.getByRole("button", { name: "Apply" })));

    // Act
    await act(async () => pending.resolve(successfulResponse()));

    // Assert
    expect(view.project.trace).not.toBe(displayedTrace);
    expect(view.trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(view.trigger);
  });

  it("closes with Escape and returns focus to the trigger", async () => {
    // Arrange
    const view = await renderSettings();
    const checkbox = view.getByRole("checkbox", { name: "Constant Folding" });
    checkbox.focus();

    // Act
    fireEvent.keyDown(checkbox, { key: "Escape" });

    // Assert
    expect(view.trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(view.trigger);
  });
});
