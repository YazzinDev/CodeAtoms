import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { demoTrace } from "../../src/infrastructure/demo/demoTrace.ts";
import { demoTraceFull } from "../../src/infrastructure/demo/demoTraceFull.ts";
import { CompilerExplorerPage } from "../../src/presentation/components/pages/CompilerExplorerPage.tsx";
import { Stage } from "../../src/domain/model/representation/Stage";
import type { Representation } from "../../src/domain/model/representation/Representation";
import optimizationResponse from "../fixtures/live-compilation/optimization-states/response.json";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";

describe("CompilerExplorerPage", () => {
  it.each([demoTrace, demoTraceFull])("renders every supplied stage in trace order", (trace) => {
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage, { trace }));
    expect(markup.match(/<h2>(.*?)<\/h2>/g)).toEqual(
      trace.representations.map((rep) => `<h2>${rep.stage}</h2>`),
    );
  });

  it("renders the horizontal workbench container with accessible role and label", () => {
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage, { trace: demoTrace }));
    expect(markup).toContain('class="compiler-explorer__workbench representation-panels"');
    expect(markup).toContain('role="region"');
    expect(markup).toContain('aria-label="Compiler Pipeline Workbench"');
  });

  it("renders a close button for each representation stage in the workbench", () => {
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage, { trace: demoTrace }));
    for (const representation of demoTrace.representations) {
      expect(markup).toContain(`aria-label="Hide ${representation.stage} panel"`);
    }
  });

  it("renders the main view highlight legend", () => {
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage, { trace: demoTrace }));
    expect(markup).toContain("Direct Transformation");
    expect(markup).toContain("Contextual Relation");
    expect(markup).not.toContain("Hover Preview");
    expect(markup).not.toContain("Eliminated (Dead Code)");
    expect(markup).not.toContain("Selected: None");
  });

  it("renders example and preset controls", () => {
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage, { trace: demoTrace }));
    expect(markup).toContain("Example:");
    expect(markup).toContain("Preset:");
    expect(markup).toContain("Array assignment");
    expect(markup).toContain("Constant folding");
  });

  it("defaults to the saved two-file example when no trace is open", () => {
    const markup = renderToStaticMarkup(createElement(CompilerExplorerPage));
    expect(markup).toContain('aria-label="Close Main.jack tab"');
    expect(markup).toContain('aria-label="Close Helper.jack tab"');
    expect(markup.match(/<h2>(.*?)<\/h2>/g)).toEqual([
      "<h2>JACK</h2>",
      "<h2>AST</h2>",
      "<h2>VM</h2>",
      "<h2>HACK</h2>",
      "<h2>BINARY</h2>",
    ]);
  });

  it("only displays optimization preset for traces that contain optimization stages", () => {
    const demoArrayMarkup = renderToStaticMarkup(
      createElement(CompilerExplorerPage, { trace: demoTrace }),
    );
    expect(demoArrayMarkup).not.toContain("Optimization Comparison");

    const foldingMarkup = renderToStaticMarkup(
      createElement(CompilerExplorerPage, { trace: demoTraceFull }),
    );
    expect(foldingMarkup).toContain("Optimization Comparison");
  });

  it("shows only the active class stages and its applicable presets", () => {
    const unchangedRepresentations: Representation[] = [
      {
        id: "OTHER_JACK",
        stage: Stage.JACK,
        sequenceNumber: 0,
        sourceFile: "Other.jack",
        content: { text: "", fragmentMappings: [] },
        fragments: [],
      },
      {
        id: "OTHER_AST",
        stage: Stage.AST,
        sequenceNumber: 0,
        sourceFile: "Other.jack",
        content: { roots: [] },
        fragments: [],
      },
      {
        id: "OTHER_VM",
        stage: Stage.VM,
        sequenceNumber: 1,
        sourceFile: "Other.jack",
        content: { text: "", fragmentMappings: [] },
        fragments: [],
      },
    ];
    const mixedTrace = {
      ...demoTraceFull,
      representations: [...unchangedRepresentations, ...demoTraceFull.representations],
    };
    const unchangedMarkup = renderToStaticMarkup(
      createElement(CompilerExplorerPage, { trace: mixedTrace }),
    );
    expect(unchangedMarkup.match(/<h2>(.*?)<\/h2>/g)).toEqual([
      "<h2>JACK</h2>",
      "<h2>AST</h2>",
      "<h2>VM</h2>",
      "<h2>HACK</h2>",
      "<h2>BINARY</h2>",
    ]);
    expect(unchangedMarkup).not.toContain("Optimization Comparison");

    const optimizedFirst = {
      ...mixedTrace,
      representations: [...demoTraceFull.representations, ...unchangedRepresentations],
    };
    const optimizedMarkup = renderToStaticMarkup(
      createElement(CompilerExplorerPage, { trace: optimizedFirst }),
    );
    expect(optimizedMarkup).toContain("<h2>OPTIMIZED_AST</h2>");
    expect(optimizedMarkup).toContain("<h2>OPTIMIZED_JACK</h2>");
    expect(optimizedMarkup).toContain("Optimization Comparison");
    expect(optimizedMarkup.match(/>Optimizations<\/button>/g)).toHaveLength(2);
    expect(unchangedMarkup.match(/>Optimizations<\/button>/g)).toBeNull();
  });

  it("renders one optimized pair when a class has multiple optimization steps", () => {
    const trace = deserializeCompilationTrace(JSON.stringify(optimizationResponse.trace));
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
  });
});
