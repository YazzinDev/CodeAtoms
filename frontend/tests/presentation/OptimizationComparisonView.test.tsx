// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import response from "../fixtures/live-compilation/optimization-control-flow/response.json";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import { OptimizationComparisonView } from "../../src/presentation/components/organisms/OptimizationComparisonView";
import { CompilerExplorerPage } from "../../src/presentation/components/pages/CompilerExplorerPage";
import type { CompilationTrace } from "../../src/domain/model/compilation/CompilationTrace";

vi.mock(import("@uiw/react-codemirror"), async (importOriginal) => ({
  ...(await importOriginal()),
  default: ({ value }: { value: string }) => createElement("pre", null, value),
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
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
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

  it("marks all descendants of changed AST subtrees", () => {
    const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
    const container = document.createElement("div");
    container.innerHTML = renderToStaticMarkup(createElement(ComparisonHarness, { trace }));
    const [beforeAst, afterAst] = container.querySelectorAll('[role="tree"]');
    const beforeLabels = [...beforeAst.querySelectorAll(".representation-tree__label")];
    const afterLabels = [...afterAst.querySelectorAll(".representation-tree__label")];
    for (const label of ["If", "Keyword TRUE", "Integer 1", "Integer 2", "Integer 3"]) {
      expect(beforeLabels.find((node) => node.textContent === label)?.className).toContain(
        "optimization-change--before",
      );
    }
    for (const label of ["Integer 1", "Integer 2"]) {
      expect(afterLabels.find((node) => node.textContent === label)?.className).toContain(
        "optimization-change--after",
      );
    }
    expect(beforeLabels.find((node) => node.textContent === "Return")?.className).not.toContain(
      "optimization-change--before",
    );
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
