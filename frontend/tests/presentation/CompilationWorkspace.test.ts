import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CompilationWorkspace } from "../../src/presentation/components/pages/CompilationWorkspace";
import { CompilerExplorerPage } from "../../src/presentation/components/pages/CompilerExplorerPage";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import twoFilesResponse from "../fixtures/live-compilation/two-files/response.json";
import osResponse from "../fixtures/live-compilation/os-standalone/response.json";

it("opens the saved example in file tabs", () => {
  const markup = renderToStaticMarkup(createElement(CompilationWorkspace));
  expect(markup).toContain("+ Open JACK files");
  expect(markup).toContain('role="tablist"');
  expect(markup).toContain("Main.jack");
  expect(markup).toContain("Helper.jack");
  expect(markup.match(/<h1>/g)).toHaveLength(1);
});

describe("Live trace workbench", () => {
  it("lists OS modules as tabs without adding their VM panels to the active project file", () => {
    const trace = deserializeCompilationTrace(JSON.stringify(osResponse.trace));
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage, { trace }));
    expect(markup).toContain("Math (OS)");
    expect(markup.match(/<h2>VM<\/h2>/g)).toHaveLength(1);
  });
  it("shows one file's five representations and the two shared outputs", () => {
    const trace = deserializeCompilationTrace(JSON.stringify(twoFilesResponse.trace));
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage, { trace }));
    expect(markup.match(/<h2>(.*?)<\/h2>/g)).toEqual([
      "<h2>JACK</h2>",
      "<h2>AST</h2>",
      "<h2>OPTIMIZED_AST</h2>",
      "<h2>OPTIMIZED_JACK</h2>",
      "<h2>VM</h2>",
      "<h2>HACK</h2>",
      "<h2>BINARY</h2>",
    ]);
    expect(markup).toContain('aria-label="Trace source files"');
  });
});
