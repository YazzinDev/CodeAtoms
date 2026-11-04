// @vitest-environment jsdom
import { act, createElement, useState, forwardRef } from "react";
import type { ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import response from "../fixtures/live-compilation/optimization-control-flow/response.json";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import { OptimizationComparisonView } from "../../src/presentation/components/organisms/OptimizationComparisonView";
import { CompilerExplorerPage } from "../../src/presentation/components/pages/CompilerExplorerPage";
import { TREE_ROW_HEIGHT_PX } from "../../src/application/services/RepresentationScrollService";
import type { CompilationTrace } from "../../src/domain/model/compilation/CompilationTrace";

vi.mock(import("@uiw/react-codemirror"), async (importOriginal) => ({
  ...(await importOriginal()),
  default: forwardRef<ReactCodeMirrorRef, { value?: string }>(({ value }, _ref) =>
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

describe("Optimization comparison view", () => {
  const containers: HTMLElement[] = [];
  afterEach(() => {
    for (const container of containers) {
      container.remove();
    }
  });

  it("selects a step and updates all four views and the change marks", async () => {
    const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
    const container = document.createElement("div");
    document.body.append(container);
    containers.push(container);
    const root = createRoot(container);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    await act(async () => root.render(createElement(ComparisonHarness, { trace })));
    expect([...container.querySelectorAll("h2")].map((heading) => heading.textContent)).toEqual([
      "Optimizations",
      "JACK before",
      "AST before",
      "AST after",
      "JACK after",
    ]);
    const buttons = [
      ...container.querySelectorAll<HTMLButtonElement>(".optimization-comparison__step"),
    ];
    expect(buttons).toHaveLength(4);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[0].textContent).toContain("Dead Code Elimination");
    await act(async () => buttons[2].click());
    expect(buttons[0].getAttribute("aria-pressed")).toBe("false");
    expect(buttons[2].getAttribute("aria-pressed")).toBe("true");
    const [beforeJack, afterJack] = [...container.querySelectorAll("pre")].map(
      (view) => view.textContent,
    );
    expect(beforeJack).toContain("let x = 1;");
    expect(afterJack).not.toContain("let x = 1;");
    await act(async () => root.unmount());
  });

  it("covers all descendants of changed AST subtrees with row regions", () => {
    const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
    const container = document.createElement("div");
    container.innerHTML = renderToStaticMarkup(createElement(ComparisonHarness, { trace }));
    const [beforeAst, afterAst] = container.querySelectorAll('[role="tree"]');
    const beforeChangedLabels = collectOptimizationChangedAstLabels(
      beforeAst,
      "optimization-change--before",
    );
    const afterChangedLabels = collectOptimizationChangedAstLabels(
      afterAst,
      "optimization-change--after",
    );
    expect(beforeChangedLabels).toEqual(
      expect.arrayContaining(["If", "Keyword TRUE", "Integer 1", "Integer 2", "Integer 3"]),
    );
    expect(afterChangedLabels).toEqual(expect.arrayContaining(["Integer 1", "Integer 2"]));
    expect(beforeChangedLabels).not.toContain("Return");
  });

  it("reuses the class tab and keeps its selected step when switching views", async () => {
    const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
    const container = document.createElement("div");
    document.body.append(container);
    containers.push(container);
    const root = createRoot(container);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    await act(async () => root.render(createElement(CompilerExplorerPage, { trace })));
    const openButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Optimizations",
    )!;
    await act(async () => openButton.click());
    const footer = container.querySelector("footer")!;
    expect(footer.textContent).toContain("Direct Transformation");
    expect(footer.textContent).toContain("Contextual Relation");
    expect(footer.textContent).toContain("Removed");
    expect(footer.textContent).toContain("Added");
    expect(footer.textContent!.indexOf("Added")).toBeLessThan(
      footer.textContent!.indexOf("Removed"),
    );
    const thirdStep = container.querySelectorAll<HTMLButtonElement>(
      ".optimization-comparison__step",
    )[2];
    await act(async () => thirdStep.click());
    const sourceTab = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      (button) => button.textContent === "Main.jack",
    )!;
    await act(async () => sourceTab.click());
    const reopenButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Optimizations",
    )!;
    await act(async () => reopenButton.click());
    expect(container.querySelectorAll('[role="tab"]')).toHaveLength(2);
    expect(
      container
        .querySelectorAll<HTMLButtonElement>(".optimization-comparison__step")[2]
        .getAttribute("aria-pressed"),
    ).toBe("true");
    await act(async () => root.unmount());
  });
});
