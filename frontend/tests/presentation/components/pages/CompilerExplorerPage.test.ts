// @vitest-environment jsdom
import { createElement } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { demoTrace } from "../../../../src/infrastructure/demo/demoTrace";
import { demoTraceFull } from "../../../../src/infrastructure/demo/demoTraceFull";
import { CompilerExplorerPage } from "../../../../src/presentation/components/pages/CompilerExplorerPage";
import optimizationResponse from "../../../fixtures/live-compilation/optimization-states/response.json";
import { deserializeCompilationTrace } from "../../../../src/infrastructure/serialization/CompilationTraceSerializer";
import { renderStatic } from "../../support/renderStatic";

describe("Compiler explorer page", () => {
  it("displays a backend trace with an unfamiliar representation name", () => {
    const customRepresentationJson = readFileSync(
      resolve("../backend/src/test/resources/trace-contract/custom-representation.expected.json"),
      "utf8",
    );
    const trace = deserializeCompilationTrace(customRepresentationJson);

    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    expect(view.getByRole("tab", { name: "Example.pas" })).toBeDefined();
    expect(view.getByRole("heading", { name: "Pascal source" })).toBeDefined();
  });

  it.each([
    { scenario: "assignment", trace: demoTrace },
    { scenario: "optimization", trace: demoTraceFull },
  ])("renders the supplied $scenario representations in trace order", ({ trace }) => {
    // Arrange
    const suppliedNames = trace.representations.map(
      (representation) => representation.displayName,
    );

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(suppliedNames);
  });

  it("exposes the workbench as a named region", () => {
    // Arrange
    const trace = demoTrace;

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    expect(view.getByRole("region", { name: "Compiler Pipeline Workbench" })).toBeDefined();
  });

  it("offers a named hide control for every displayed representation", () => {
    // Arrange
    const trace = demoTrace;

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    const hideControls = view.getAllByRole("button", { name: /^Hide .* panel$/ });
    expect(hideControls.map((button) => button.getAttribute("aria-label"))).toEqual(
      trace.representations.map((representation) => `Hide ${representation.displayName} panel`),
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

  it("provides a labeled example control", () => {
    // Arrange
    const trace = demoTrace;

    // Act
    const view = renderStatic(createElement(CompilerExplorerPage, { trace }));

    // Assert
    expect(view.getByRole("button", { name: "Open example" })).toBeDefined();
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
    ).toEqual(["Jack", "AST", "VM", "Hack", "Binary"]);
  });

  it.each([
    {
      sourceFile: "Main.jack",
      expectedStages: ["Jack", "AST", "Optimized AST", "Optimized Jack", "VM", "Hack", "Binary"],
    },
    {
      sourceFile: "Helper.jack",
      expectedStages: ["Jack", "AST", "VM", "Hack", "Binary"],
    },
  ])(
    "shows final representations for $sourceFile beside the available history tabs",
    ({ sourceFile, expectedStages }) => {
      // Arrange
      const trace = deserializeCompilationTrace(JSON.stringify(optimizationResponse.trace));
      const activeFileFirst = {
        ...trace,
        representations: [
          ...trace.representations.filter(
            (representation) =>
              representation.sources.length === 1 && representation.sources[0] === sourceFile,
          ),
          ...trace.representations.filter(
            (representation) =>
              !(representation.sources.length === 1 && representation.sources[0] === sourceFile),
          ),
        ],
      };

      // Act
      const view = renderStatic(createElement(CompilerExplorerPage, { trace: activeFileFirst }));

      // Assert
      expect(
        view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
      ).toEqual(expectedStages);
      expect(view.getByRole("tab", { name: "Optimizations: Main.jack" })).toBeDefined();
    },
  );
});
