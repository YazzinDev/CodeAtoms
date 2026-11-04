// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CompilationWorkspace } from "../../src/presentation/components/pages/CompilationWorkspace";
import { CompilerExplorerPage } from "../../src/presentation/components/pages/CompilerExplorerPage";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import twoFilesResponse from "../fixtures/live-compilation/two-files/response.json";
import osResponse from "../fixtures/live-compilation/os-standalone/response.json";
import type { WorkspaceRestoreResult } from "../../src/application/ports/WorkspaceRepository";

it.each(["saved", "empty", "failure"] as const)(
  "keeps the header and a throbber visible until %s restoration finishes",
  async (restoreOutcome) => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const container = document.createElement("div");
    const root = createRoot(container);
    let finishRestore!: (result: WorkspaceRestoreResult) => void;
    let failRestore!: (error: Error) => void;
    const repository = {
      loadWorkspace: () =>
        new Promise<WorkspaceRestoreResult>((resolve, reject) => {
          finishRestore = resolve;
          failRestore = reject;
        }),
      saveWorkspace: async () => {},
    };
    try {
      await act(async () => root.render(createElement(CompilationWorkspace, { repository })));
      const header = container.querySelector("header");
      expect(header?.querySelector("h1")?.textContent).toBe("Compiler Explorer");
      expect(header?.querySelector('[role="status"]')).toBeNull();
      expect(
        container.querySelector('.compiler-explorer__loading [role="status"]')?.textContent,
      ).toBe("Restoring workspace…");
      expect(header?.querySelector('[aria-label="Open example"]')).toHaveProperty("disabled", true);
      expect(container.querySelector('[aria-busy="true"] .throbber')).not.toBeNull();
      expect(container.querySelector('[role="tablist"]')).toBeNull();
      expect(container.querySelector('[role="tabpanel"]')).toBeNull();
      expect(container.querySelector("h2")).toBeNull();
      await act(async () => {
        if (restoreOutcome === "failure") {
          failRestore(new Error("Storage unavailable"));
        } else {
          finishRestore({
            workspace:
              restoreOutcome === "saved"
                ? {
                    sources: [],
                    selectedOptimizationRules: [],
                    trace: deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace)),
                  }
                : null,
          });
        }
      });
      expect(container.querySelector("header")).toBe(header);
      expect(container.querySelector(".throbber")).toBeNull();
      expect(container.querySelector('[role="tablist"]')).not.toBeNull();
      expect(container.querySelector("h2")).not.toBeNull();
      expect(container.querySelector('[role="status"]')).toBeNull();
      expect(container.textContent).not.toContain("Clear saved data");
    } finally {
      await act(async () => root.unmount());
    }
  },
);

it("opens the example in file tabs when browser storage has no project", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement("div");
  const root = createRoot(container);
  const repository = {
    loadWorkspace: async () => ({ workspace: null }),
    saveWorkspace: async () => {},
  };
  try {
    await act(async () => root.render(createElement(CompilationWorkspace, { repository })));
    const markup = container.innerHTML;
    expect(markup).toContain("+ Open JACK files");
    expect(markup).toContain('role="tablist"');
    expect(markup).toContain("Main.jack");
    expect(markup).toContain("Helper.jack");
    expect(markup.match(/<h1>/g)).toHaveLength(1);
  } finally {
    await act(async () => root.unmount());
  }
});

describe("Live trace workbench", () => {
  it("lists OS modules as tabs without adding their VM panels to the active project file", () => {
    const trace = deserializeCompilationTrace(JSON.stringify(osResponse.trace));
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage, { trace }));
    expect(markup).toContain("Math (OS)");
    expect(markup.match(/<h2>VM<\/h2>/g)).toHaveLength(1);
  });
  it("shows only the active file's representations and shared outputs", () => {
    const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage, { trace }));
    expect(markup.match(/<h2>(.*?)<\/h2>/g)).toEqual([
      "<h2>JACK</h2>",
      "<h2>AST</h2>",
      "<h2>VM</h2>",
      "<h2>HACK</h2>",
      "<h2>BINARY</h2>",
    ]);
    expect(markup).toContain('aria-label="Trace source files"');
  });
});
