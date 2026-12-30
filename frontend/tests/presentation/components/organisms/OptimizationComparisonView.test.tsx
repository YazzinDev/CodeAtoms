// @vitest-environment jsdom
import { createElement, forwardRef } from "react";
import type { ReactCodeMirrorProps, ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { renderStatic } from "../../support/renderStatic";
import { stubResizeObserver } from "../../support/resizeObserver";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { controlFlowTrace } from "../../../fixtures/live-compilation/compilationTraces";
import { useFragmentSelection } from "../../../../src/presentation/hooks/useFragmentSelection";
import { useTraceGraph } from "../../../../src/presentation/hooks/useTraceGraph";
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
  const { indices, panelGraph } = useTraceGraph(trace);
  const { selectedFragmentId: _selectedFragmentId, ...selection } = useFragmentSelection(indices);
  return createElement(OptimizationComparisonView, {
    trace,
    sourceFile: "Main.jack",
    graphIndices: indices,
    panelGraph,
    ...selection,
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

beforeEach(() => {
  stubResizeObserver();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Optimization comparison view", () => {
  it("shows an unchanged representation on both sides", () => {
    const trace = controlFlowTrace();
    const firstStep = trace.optimizationSteps[0];
    const traceWithUnchangedView = {
      ...trace,
      optimizationSteps: [
        {
          ...firstStep,
          beforeRepresentationIds: [...firstStep.beforeRepresentationIds, "VM_0"],
          afterRepresentationIds: [...firstStep.afterRepresentationIds, "VM_0"],
        },
      ],
    };

    const view = render(<ComparisonHarness trace={traceWithUnchangedView} />);

    expect(view.getByRole("heading", { name: "VM before" })).toBeDefined();
    expect(view.getByRole("heading", { name: "VM after" })).toBeDefined();
  });

  it("displays different numbers of producer-defined views on each side", () => {
    const trace = controlFlowTrace();
    const firstStep = trace.optimizationSteps[0];
    const genericTrace = {
      ...trace,
      representations: trace.representations.map((representation) => ({
        ...representation,

        displayName: representation.id,
      })),
      optimizationSteps: [
        {
          ...firstStep,
          beforeRepresentationIds: [...firstStep.beforeRepresentationIds, "VM_0"],
          afterRepresentationIds: [firstStep.afterRepresentationIds[1]],
        },
      ],
    };

    const view = render(<ComparisonHarness trace={genericTrace} />);

    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual([
      "Optimizations",
      "JACK_0 before",
      "VM_0 before",
      "AST_0 before",
      "OPTIMIZED_AST_0 after",
    ]);
  });

  it("announces the confirmed fragment until a new trace reuses the same IDs", () => {
    const view = render(<CompilerExplorerPage trace={controlFlowTrace()} />);
    fireEvent.click(view.getByRole("tab", { name: "Optimizations: Main.jack" }));
    const ast = view.getByRole("application", { name: "AST before" });
    fireEvent.focus(ast);
    fireEvent.keyDown(ast, { key: "ArrowDown" });
    fireEvent.keyDown(ast, { key: " " });
    const announcement = view.getByRole("tabpanel").querySelector(':scope > [aria-live="polite"]');
    expect(announcement?.textContent).toBe("Class Main. Direct match.");

    view.rerender(<CompilerExplorerPage trace={controlFlowTrace()} />);

    const panel = view.getByRole("tabpanel");
    expect(panel.querySelector(':scope > [aria-live="polite"]')?.textContent).toBe("");
  });

  it("labels the step list with its heading without a separate landmark or instructions", () => {
    const view = render(<ComparisonHarness trace={controlFlowTrace()} />);
    const heading = view.getByRole("heading", { name: "Optimizations" });
    const stepList = view.getByRole("listbox", { name: "Optimizations", description: "" });

    expect(stepList.getAttribute("aria-labelledby")).toBe(heading.id);
    expect(view.queryByRole("complementary")).toBeNull();
  });

  it("selects steps with arrow keys while focus stays on the list", () => {
    const view = render(<ComparisonHarness trace={controlFlowTrace()} />);
    const stepList = view.getByRole("listbox", { name: "Optimizations" });
    const steps = within(stepList).getAllByRole("option");
    stepList.focus();

    fireEvent.keyDown(stepList, { key: "ArrowDown" });
    expect(document.activeElement).toBe(stepList);
    expect(steps[1].getAttribute("aria-selected")).toBe("true");
    expect(stepList.getAttribute("aria-activedescendant")).toBe(steps[1].id);
    expect(
      [...view.container.querySelectorAll(".optimization-comparison__panels:not([hidden]) pre")][0]
        .textContent,
    ).toContain("let x = 1;");

    fireEvent.keyDown(stepList, { key: "ArrowRight" });
    expect(steps[2].getAttribute("aria-selected")).toBe("true");
    expect(
      [...view.container.querySelectorAll(".optimization-comparison__panels:not([hidden]) pre")][1]
        .textContent,
    ).not.toContain("let x = 1;");
    fireEvent.keyDown(stepList, { key: "ArrowLeft" });
    expect(steps[1].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(stepList, { key: "ArrowUp" });
    fireEvent.keyDown(stepList, { key: "ArrowUp" });
    expect(steps[0].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(stepList, { key: "ArrowDown", shiftKey: true });
    expect(steps[0].getAttribute("aria-selected")).toBe("true");
    const spaceKey = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
    fireEvent(stepList, spaceKey);
    expect(spaceKey.defaultPrevented).toBe(true);
    expect(steps[0].getAttribute("aria-selected")).toBe("true");
    expect(steps.every((step) => step.tabIndex === -1)).toBe(true);
  });
  it("shows the first step selected beside its four representations", () => {
    // Arrange
    const trace = controlFlowTrace();

    // Act
    const view = render(<ComparisonHarness trace={trace} />);

    // Assert
    expect(
      view.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual([
      "Optimizations",
      "Jack before",
      "Optimized Jack after",
      "AST before",
      "Optimized AST after",
    ]);
    const stepList = within(view.getByRole("listbox", { name: "Optimizations" }));
    expect(stepList.getAllByRole("option")).toHaveLength(4);
    expect(
      stepList
        .getByRole("option", { name: /^1\. Unreachable Code Elimination/ })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("selects an assignment removal and shows the corresponding before and after text", () => {
    // Arrange
    const view = render(<ComparisonHarness trace={controlFlowTrace()} />);
    const stepButton = view.getByRole("option", { name: /^3\. Dead Assignment Elimination/ });

    // Act
    fireEvent.click(stepButton);

    // Assert
    expect(stepButton.getAttribute("aria-selected")).toBe("true");
    expect(
      view
        .getByRole("option", { name: /^1\. Unreachable Code Elimination/ })
        .getAttribute("aria-selected"),
    ).toBe("false");
    const [beforeJack, afterJack] = [
      ...view.container.querySelectorAll(".optimization-comparison__panels:not([hidden]) pre"),
    ].map((codeView) => codeView.textContent);
    expect(beforeJack).toContain("let x = 1;");
    expect(afterJack).not.toContain("let x = 1;");
  });

  it("covers all descendants of changed AST subtrees with row regions", () => {
    // Arrange
    const trace = controlFlowTrace();

    // Act
    const view = renderStatic(<ComparisonHarness trace={trace} />);
    const beforeAst = view.getByRole("application", { name: "AST before" });
    const afterAst = view.getByRole("application", { name: "Optimized AST after" });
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
      expect.arrayContaining(["If", "Keyword True", "Integer 1", "Integer 2", "Integer 3"]),
    );
    expect(afterChangedLabels).toEqual(expect.arrayContaining(["Integer 1", "Integer 2"]));
    expect(beforeChangedLabels).not.toContain("Return");
  });

  it("shows the transformation and change legend in an optimization tab", () => {
    // Arrange
    const view = render(<CompilerExplorerPage trace={controlFlowTrace()} />);

    // Act
    fireEvent.click(view.getByRole("tab", { name: "Optimizations: Main.jack" }));

    // Assert
    const legend = within(view.getByRole("contentinfo"));
    expect(legend.getByText("Direct match")).toBeDefined();
    expect(legend.getByText("Contextual match")).toBeDefined();
    expect(legend.getByText("Removed")).toBeDefined();
    expect(legend.getByText("Added")).toBeDefined();
  });

  it("reuses the class tab and restores its selected step after switching views", () => {
    // Arrange
    const view = render(<CompilerExplorerPage trace={controlFlowTrace()} />);
    const preparedComparisons = view.container.querySelectorAll(".optimization-comparison__panels");
    const thirdStepEditor = preparedComparisons[2].querySelector("pre");
    expect(preparedComparisons).toHaveLength(4);
    expect(thirdStepEditor).not.toBeNull();
    fireEvent.click(view.getByRole("tab", { name: "Optimizations: Main.jack" }));
    fireEvent.click(view.getByRole("option", { name: /^3\. Dead Assignment Elimination/ }));
    fireEvent.click(view.getByRole("tab", { name: "Main.jack" }));

    // Act
    fireEvent.click(view.getByRole("tab", { name: "Optimizations: Main.jack" }));

    // Assert
    expect(view.getAllByRole("tab")).toHaveLength(2);
    expect(view.container.querySelector(".optimization-comparison__panels:not([hidden]) pre")).toBe(
      thirdStepEditor,
    );
    expect(
      view
        .getByRole("option", { name: /^3\. Dead Assignment Elimination/ })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });
});
