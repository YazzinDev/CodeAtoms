// @vitest-environment jsdom
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { demoTrace } from "../../../../src/infrastructure/demo/demoTrace";
import { demoTraceFull } from "../../../../src/infrastructure/demo/demoTraceFull";
import { CompilerExplorerPage } from "../../../../src/presentation/components/pages/CompilerExplorerPage";
import optimizationResponse from "../../../fixtures/live-compilation/optimization-states/response.json";
import { deserializeCompilationTrace } from "../../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { renderStatic } from "../../support/renderStatic";

describe("Compiler explorer page", () => {
  it.each([
    { scenario: "assignment", trace: demoTrace },
    { scenario: "optimization", trace: demoTraceFull },
  ])("renders the supplied $scenario stages in trace order", ({ trace }) => {
    // Arrange
    const suppliedStages = trace.representations.map((representation) => representation.stage);

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(suppliedStages);
  });

  it("exposes the workbench as a named region", () => {
    // Arrange
    const trace = demoTrace;

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    expect(view.getByRole("region", { name: "Compiler Pipeline Workbench" })).toBeDefined();
  });

  it("offers a named hide control for every displayed stage", () => {
    // Arrange
    const trace = demoTrace;

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    const hideControls = view.getAllByRole("button", { name: /^Hide .* panel$/ });
    expect(hideControls.map((button) => button.getAttribute("aria-label"))).toEqual(
      trace.representations.map((representation) => `Hide ${representation.stage} panel`),
    );
  });

  it("explains direct and contextual highlighting", () => {
    // Arrange
    const trace = demoTrace;

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    expect(view.getByText("Direct Transformation")).toBeDefined();
    expect(view.getByText("Contextual Relation")).toBeDefined();
  });

  it("provides labeled example and preset controls", () => {
    // Arrange
    const trace = demoTrace;

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    expect(view.getByRole("combobox", { name: "Open example" })).toBeDefined();
    expect(view.getByRole("combobox", { name: /Preset/ })).toBeDefined();
    expect(view.getByRole("option", { name: "Array assignment" })).toBeDefined();
    expect(view.getByRole("option", { name: "Constant folding" })).toBeDefined();
  });

  it("defaults to the saved two-file example", () => {
    // Arrange
    const page = createElement(CompilerExplorerPage);

    // Act
    const view = renderStatic(page);

    // Assert
    expect(view.getByRole("tab", { name: "Main.jack" })).toBeDefined();
    expect(view.getByRole("tab", { name: "Helper.jack" })).toBeDefined();
    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["JACK", "AST", "VM", "HACK", "BINARY"]);
  });

  it.each([
    {
      sourceFile: "Main.jack",
      expectedStages: ["JACK", "AST", "OPTIMIZED_AST", "OPTIMIZED_JACK", "VM", "HACK", "BINARY"],
      canCompare: true,
    },
    {
      sourceFile: "Helper.jack",
      expectedStages: ["JACK", "AST", "VM", "HACK", "BINARY"],
      canCompare: false,
    },
  ])(
    "shows only the final states and applicable presets of $sourceFile",
    ({ sourceFile, expectedStages, canCompare }) => {
      // Arrange
      const trace = deserializeCompilationTrace(JSON.stringify(optimizationResponse.trace));
      const activeFileFirst = {
        ...trace,
        representations: [
          ...trace.representations.filter(
            (representation) => representation.sourceFile === sourceFile,
          ),
          ...trace.representations.filter(
            (representation) => representation.sourceFile !== sourceFile,
          ),
        ],
      };

      // Act
      const view = renderStatic(createElement(CompilerExplorerPage, { trace: activeFileFirst }));

      // Assert
      expect(
        view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
      ).toEqual(expectedStages);
      expect(view.queryAllByRole("option", { name: "Optimization Comparison" })).toHaveLength(
        canCompare ? 1 : 0,
      );
      expect(view.queryAllByRole("button", { name: "Optimizations" })).toHaveLength(
        canCompare ? 2 : 0,
      );
    },
  );
});
