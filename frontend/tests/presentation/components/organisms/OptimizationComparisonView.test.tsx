// @vitest-environment jsdom
import { createElement, forwardRef, useState } from "react";
import type { ReactCodeMirrorProps, ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { renderStatic } from "../../support/renderStatic";
import { afterEach, describe, expect, it, vi } from "vitest";
import { controlFlowTrace } from "../../../fixtures/live-compilation/compilationTraces";
import { buildGraphIndices } from "../../../../src/domain/services/GraphIndexBuilder";
import { OptimizationComparisonView } from "../../../../src/presentation/components/organisms/OptimizationComparisonView";
import { CompilerExplorerPage } from "../../../../src/presentation/components/pages/CompilerExplorerPage";
import { TREE_ROW_HEIGHT_PX } from "../../../../src/application/services/RepresentationScrollService";
import type { CompilationTrace } from "../../../../src/domain/model/compilation/CompilationTrace";

vi.mock(import("@uiw/react-codemirror"), async (importOriginal) => ({
  ...(await importOriginal()),
  default: forwardRef<ReactCodeMirrorRef, ReactCodeMirrorProps>(({ value }, _ref) =>
    createElement("pre", null, value),
  ),
}));

function ComparisonHarness({ trace }: { readonly trace: CompilationTrace }) {
  const [selectedRelationId, setSelectedRelationId] = useState<string | undefined>();
  return createElement(OptimizationComparisonView, {
    trace,
    sourceFile: "Main.jack",
    graphIndices: buildGraphIndices(trace),
    selectedRelationId,
    onSelectOptimizationStep: setSelectedRelationId,
  });
}

function collectOptimizationChangedAstLabels(
  treeContainer: Element,
  optimizationChangeClassName: string,
): string[] {
  const optimizationChangeRegions = [
    ...treeContainer.querySelectorAll<HTMLElement>(
      `.tree-highlight-layer--optimization-change .${optimizationChangeClassName}`,
    ),
  ];
  const renderedAstLabels = [...treeContainer.querySelectorAll(".representation-tree__label")];
  return renderedAstLabels
    .filter((_, renderedTreeRowIndex) =>
      optimizationChangeRegions.some((optimizationChangeRegion) => {
        const firstChangedRowIndex =
          Number.parseFloat(optimizationChangeRegion.style.top) / TREE_ROW_HEIGHT_PX;
        const changedRowCount =
          Number.parseFloat(optimizationChangeRegion.style.height) / TREE_ROW_HEIGHT_PX;
        return (
          renderedTreeRowIndex >= firstChangedRowIndex &&
          renderedTreeRowIndex < firstChangedRowIndex + changedRowCount
        );
      }),
    )
    .map((astLabel) => astLabel.textContent ?? "");
}

afterEach(cleanup);

describe("Optimization comparison view", () => {
  it("shows the first step selected beside its four representations", () => {
    // Arrange
    const trace = controlFlowTrace();

    // Act
    const view = render(<ComparisonHarness trace={trace} />);

    // Assert
    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Optimizations", "JACK before", "AST before", "AST after", "JACK after"]);
    const stepList = within(view.getByRole("complementary", { name: "Optimization steps" }));
    expect(stepList.getAllByRole("button")).toHaveLength(4);
    expect(
      stepList
        .getByRole("button", { name: /^1\. Dead Code Elimination/ })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("selects an assignment removal and shows the corresponding before and after text", () => {
    // Arrange
    const view = render(<ComparisonHarness trace={controlFlowTrace()} />);
    const stepButton = view.getByRole("button", { name: /^3\. Dead Assignment Elimination/ });

    // Act
    fireEvent.click(stepButton);

    // Assert
    expect(stepButton.getAttribute("aria-pressed")).toBe("true");
    expect(
      view.getByRole("button", { name: /^1\. Dead Code Elimination/ }).getAttribute("aria-pressed"),
    ).toBe("false");
    const [beforeJack, afterJack] = [...view.container.querySelectorAll("pre")].map(
      (codeView) => codeView.textContent,
    );
    expect(beforeJack).toContain("let x = 1;");
    expect(afterJack).not.toContain("let x = 1;");
  });

  it("covers all descendants of changed AST subtrees with row regions", () => {
    // Arrange
    const trace = controlFlowTrace();

    // Act
    const view = renderStatic(<ComparisonHarness trace={trace} />);
    const [beforeAst, afterAst] = view.getAllByRole("tree");
    const beforeChangedLabels = collectOptimizationChangedAstLabels(
      beforeAst,
      "optimization-change--before",
    );
    const afterChangedLabels = collectOptimizationChangedAstLabels(
      afterAst,
      "optimization-change--after",
    );

    // Assert
    expect(beforeChangedLabels).toEqual(
      expect.arrayContaining(["If", "Keyword TRUE", "Integer 1", "Integer 2", "Integer 3"]),
    );
    expect(afterChangedLabels).toEqual(expect.arrayContaining(["Integer 1", "Integer 2"]));
    expect(beforeChangedLabels).not.toContain("Return");
  });

  it("shows the transformation and change legend in an optimization tab", () => {
    // Arrange
    const view = render(<CompilerExplorerPage trace={controlFlowTrace()} />);

    // Act
    fireEvent.click(
      within(view.getByRole("heading", { name: "OPTIMIZED_JACK" }).closest("section")!).getByRole(
        "button",
        { name: "Optimizations" },
      ),
    );

    // Assert
    const legend = within(view.getByRole("contentinfo"));
    expect(legend.getByText("Direct Transformation")).toBeDefined();
    expect(legend.getByText("Contextual Relation")).toBeDefined();
    expect(legend.getByText("Removed")).toBeDefined();
    expect(legend.getByText("Added")).toBeDefined();
  });

  it("reuses the class tab and restores its selected step after switching views", () => {
    // Arrange
    const view = render(<CompilerExplorerPage trace={controlFlowTrace()} />);
    fireEvent.click(
      within(view.getByRole("heading", { name: "OPTIMIZED_JACK" }).closest("section")!).getByRole(
        "button",
        { name: "Optimizations" },
      ),
    );
    fireEvent.click(view.getByRole("button", { name: /^3\. Dead Assignment Elimination/ }));
    fireEvent.click(view.getByRole("tab", { name: "Main.jack" }));

    // Act
    fireEvent.click(
      within(view.getByRole("heading", { name: "OPTIMIZED_JACK" }).closest("section")!).getByRole(
        "button",
        { name: "Optimizations" },
      ),
    );

    // Assert
    expect(view.getAllByRole("tab")).toHaveLength(2);
    expect(
      view
        .getByRole("button", { name: /^3\. Dead Assignment Elimination/ })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
