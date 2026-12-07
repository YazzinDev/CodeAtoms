// @vitest-environment jsdom
import { workspaceAdapters } from "../../support/workspaceAdapters";
import { TargetCompiler } from "../../../../src/application/model/TargetCompiler";
import { createElement } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompilationWorkspace } from "../../../../src/presentation/components/pages/CompilationWorkspace";
import { CompilerExplorerPage } from "../../../../src/presentation/components/pages/CompilerExplorerPage";
import { deserializeCompilationTrace } from "../../../../src/infrastructure/serialization/CompilationTraceSerializer";
import twoFilesResponse from "../../../fixtures/live-compilation/two-files/response.json";
import osResponse from "../../../fixtures/live-compilation/os-standalone/response.json";
import { renderStatic } from "../../support/renderStatic";
import { stubResizeObserver } from "../../support/resizeObserver";
import type {
  WorkspaceRepository,
  WorkspaceRestoreResult,
} from "../../../../src/application/ports/WorkspaceRepository";

function pendingWorkspaceRestoration() {
  let finishRestore!: (result: WorkspaceRestoreResult) => void;
  let failRestore!: (error: Error) => void;
  const restoration = new Promise<WorkspaceRestoreResult>((resolve, reject) => {
    finishRestore = resolve;
    failRestore = reject;
  });
  const repository: WorkspaceRepository = {
    loadWorkspace: () => restoration,
    saveWorkspace: async () => {},
  };
  return { repository, finishRestore, failRestore };
}

it("keeps the header visible and workspace controls unavailable during restoration", async () => {
  // Arrange
  const { repository } = pendingWorkspaceRestoration();
  let view!: ReturnType<typeof render>;

  // Act
  await act(async () => {
    view = render(createElement(CompilationWorkspace, { ...workspaceAdapters, repository }));
  });

  // Assert
  const header = view
    .getByRole("heading", { name: "Compiler Explorer", level: 1 })
    .closest("header")!;
  const loadingStatus = view.getByRole("status");
  expect(loadingStatus.textContent).toBe("Restoring workspace…");
  expect(header.contains(loadingStatus)).toBe(false);
  expect(view.getByRole("button", { name: "Open example" })).toHaveProperty("disabled", true);
  expect(view.getByLabelText("Workspace").getAttribute("aria-busy")).toBe("true");
  expect(view.getByLabelText("Workspace").querySelector(".throbber")).not.toBeNull();
  expect(view.queryByRole("tablist")).toBeNull();
  expect(view.queryByRole("tabpanel")).toBeNull();
  expect(view.queryByRole("heading", { level: 2 })).toBeNull();
});

it.each(["saved", "empty", "failure"] as const)(
  "displays the workbench and preserves the header after %s restoration",
  async (restoreOutcome) => {
    // Arrange
    const restoration = pendingWorkspaceRestoration();
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(
        createElement(CompilationWorkspace, {
          ...workspaceAdapters,
          repository: restoration.repository,
        }),
      );
    });
    const header = view
      .getByRole("heading", { name: "Compiler Explorer", level: 1 })
      .closest("header");

    // Act
    await act(async () => {
      if (restoreOutcome === "failure") {
        restoration.failRestore(new Error("Storage unavailable"));
        return;
      }
      restoration.finishRestore({
        workspace:
          restoreOutcome === "saved"
            ? {
                sources: [],
                selectedCompiler: TargetCompiler.JACK,
                selectedOptimizationRules: [],
                trace: deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace)),
              }
            : null,
      });
    });

    // Assert
    expect(
      view.getByRole("heading", { name: "Compiler Explorer", level: 1 }).closest("header"),
    ).toBe(header);
    expect(view.queryByRole("status")).toBeNull();
    expect(view.container.querySelector(".throbber")).toBeNull();
    expect(view.getByRole("tablist", { name: "Trace source files" })).toBeDefined();
    expect(view.getByRole("tabpanel")).toBeDefined();
    expect(view.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(0);
  },
);

beforeEach(() => {
  stubResizeObserver();
  Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [] });
  Object.defineProperty(Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => new DOMRect(),
  });
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Range.prototype, "getClientRects");
  Reflect.deleteProperty(Range.prototype, "getBoundingClientRect");
  vi.unstubAllGlobals();
});

it("opens the example in named file tabs when browser storage has no project", async () => {
  // Arrange
  const repository = {
    loadWorkspace: async () => ({ workspace: null }),
    saveWorkspace: async () => {},
  };
  const workspace = createElement(CompilationWorkspace, { ...workspaceAdapters, repository });

  // Act
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(workspace);
  });

  // Assert
  expect(view.getByRole("button", { name: "Open files" })).toBeDefined();
  expect(view.getByRole("tablist", { name: "Trace source files" })).toBeDefined();
  expect(view.getByRole("tab", { name: "AddOne.jack" })).toBeDefined();
  expect(view.getAllByRole("heading", { level: 1 })).toHaveLength(1);
});

describe("Live trace workbench", () => {
  it("shows the linked OS without adding another source tab or VM panel", () => {
    // Arrange
    const trace = deserializeCompilationTrace(JSON.stringify(osResponse.trace));

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    expect(view.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Helper.jack",
      "Other.jack",
    ]);
    expect(view.getAllByRole("heading", { name: "VM", level: 2 })).toHaveLength(1);
  });

  it("shows the active file stages followed by shared outputs", () => {
    // Arrange
    const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Jack", "AST", "VM", "Hack", "Binary"]);
    expect(view.getByRole("tablist", { name: "Trace source files" })).toBeDefined();
  });
});
