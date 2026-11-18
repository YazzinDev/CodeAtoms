// @vitest-environment jsdom
import { useLayoutEffect } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceRepository } from "../../../../src/application/ports/WorkspaceRepository";
import { useCompilationProject } from "../../../../src/presentation/hooks/useCompilationProject";
import { OptimizationSettingsDropdown } from "../../../../src/presentation/components/molecules/OptimizationSettingsDropdown";
import { compiledExampleTrace } from "../../../../src/infrastructure/demo/compiledExampleTrace";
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
    const compilationProject = useCompilationProject(workspaceRepository, []);
    useLayoutEffect(() => {
      project = compilationProject;
    });
    return (
      <OptimizationSettingsDropdown
        supportedOptimizations={
          TARGET_COMPILERS[compilationProject.selectedCompiler].supportedOptimizations
        }
        selectedOptimizationRules={compilationProject.selectedOptimizationRules}
        onSelectOptimizationRules={compilationProject.setSelectedOptimizationRules}
        canApplyOptimizationRules={compilationProject.canApplyOptimizationRules}
        isBusy={compilationProject.busyMessage !== null}
        onApplyOptimizationRules={compilationProject.applyOptimizationRules}
      />
    );
  }
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(<ProjectHarness />);
  });
  const trigger = view.getByRole("button", { name: "Toggle optimizations" });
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

    fireEvent.click(view.getByRole("button", { name: "Toggle optimizations" }));

    expect(view.getAllByRole("checkbox")).toHaveLength(2);
    expect(
      (view.getByRole("checkbox", { name: "Constant Folding" }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(
      (view.getByRole("checkbox", { name: "Constant Propagation" }) as HTMLInputElement).checked,
    ).toBe(false);
  });

  it("shows all optimization rules selected and disables Apply for examples", async () => {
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
      expect((view.getByRole("checkbox", { name: label }) as HTMLInputElement).checked).toBe(true);
    }
    expect((view.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("keeps checkbox changes as a draft without submitting a request", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () =>
      view.project.compileFiles([sourceFile("Main.jack"), sourceFile("Helper.jack")]),
    );
    view.fetchRequest.mockClear();

    // Act
    fireEvent.click(view.getByRole("checkbox", { name: "Constant Folding" }));

    // Assert
    expect(view.fetchRequest).not.toHaveBeenCalled();
    expect(view.project.selectedOptimizationRules).not.toContain("CONSTANT_FOLDING");
  });

  it("applies the draft rules to every retained file and restores trigger focus", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () =>
      view.project.compileFiles([sourceFile("Main.jack"), sourceFile("Helper.jack")]),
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
    expect([...submittedBody.enabledOptimizationRules].sort()).toEqual([
      "CONSTANT_FOLDING",
      "CONSTANT_PROPAGATION",
      "DEAD_ASSIGNMENT_ELIMINATION",
      "UNUSED_VARIABLE_ELIMINATION",
    ]);
    expect(view.project.selectedOptimizationRules).toEqual(submittedBody.enabledOptimizationRules);
    expect(view.trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(view.trigger);
  });

  it("compiles newly opened files with an empty draft rule selection", async () => {
    // Arrange
    const view = await renderSettings();
    for (const checkbox of view.getAllByRole("checkbox")) {
      fireEvent.click(checkbox);
    }

    // Act
    await act(async () => view.project.compileFiles([sourceFile("Example.jack")]));

    // Assert
    expect(view.fetchRequest).toHaveBeenCalledTimes(1);
    expect(JSON.parse(view.fetchRequest.mock.calls[0][1].body).enabledOptimizationRules).toEqual(
      [],
    );
  });

  it("keeps the successful trace and pending draft after a failed Apply", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () => view.project.compileFiles([sourceFile("Example.jack")]));
    const successfulTrace = view.project.trace;
    fireEvent.click(view.getByRole("checkbox", { name: "Constant Folding" }));
    const diagnostics = [{ code: "INVALID_SOURCE", message: "Invalid source." }];
    view.fetchRequest.mockResolvedValueOnce(
      new Response(JSON.stringify({ diagnostics }), { status: 422 }),
    );

    // Act
    await act(async () => view.project.applyOptimizationRules());

    // Assert
    expect(view.project.trace).toBe(successfulTrace);
    expect(view.project.selectedOptimizationRules).not.toContain("CONSTANT_FOLDING");
    expect(view.project.diagnostics).toEqual(diagnostics);
    expect(view.project.canApplyOptimizationRules).toBe(true);
  });

  it("discards obsolete responses and clears sources when showing an example", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () => view.project.compileFiles([sourceFile("Example.jack")]));
    const pending = pendingResponse();
    view.fetchRequest.mockReturnValueOnce(pending.promise);
    let applying!: Promise<void>;
    await act(async () => {
      applying = view.project.applyOptimizationRules();
    });
    const requestSignal: AbortSignal = view.fetchRequest.mock.calls[1][1].signal;

    // Act
    act(() => view.project.displayTrace(compiledExampleTrace));
    await act(async () => {
      pending.resolve(successfulResponse());
      await applying;
    });

    // Assert
    expect(requestSignal.aborted).toBe(true);
    expect(view.project.trace).toBe(compiledExampleTrace);
    expect(view.project.canApplyOptimizationRules).toBe(false);
    expect((view.getByRole("button", { name: "Apply" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("keeps submitted rules fixed while the draft changes during compilation", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () => view.project.compileFiles([sourceFile("Example.jack")]));
    const pending = pendingResponse();
    view.fetchRequest.mockReturnValueOnce(pending.promise);
    let applying!: Promise<void>;
    await act(async () => {
      applying = view.project.applyOptimizationRules();
    });

    // Act
    fireEvent.click(view.getByRole("checkbox", { name: "Constant Folding" }));
    await act(async () => {
      pending.resolve(successfulResponse());
      await applying;
    });

    // Assert
    expect(view.project.selectedOptimizationRules).not.toContain("CONSTANT_FOLDING");
    expect(
      JSON.parse(view.fetchRequest.mock.calls[1][1].body).enabledOptimizationRules.sort(),
    ).toEqual([
      "CONSTANT_FOLDING",
      "CONSTANT_PROPAGATION",
      "DEAD_ASSIGNMENT_ELIMINATION",
      "UNREACHABLE_CODE_ELIMINATION",
      "UNUSED_VARIABLE_ELIMINATION",
    ]);
  });

  it("keeps the menu and trace visible while compilation is pending", async () => {
    // Arrange
    const view = await renderSettings();
    await act(async () => view.project.compileFiles([sourceFile("Example.jack")]));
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
    await act(async () => view.project.compileFiles([sourceFile("Example.jack")]));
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
