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

it("opens the example in file tabs when browser storage has no project", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.createElement("div");
  const root = createRoot(container);
  const repository = {
    loadWorkspace: async () => ({ workspace: null, warning: null }),
    saveWorkspace: async () => {},
    clearWorkspace: async () => {},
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
