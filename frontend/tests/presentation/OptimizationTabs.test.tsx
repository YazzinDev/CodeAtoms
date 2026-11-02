// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import response from "../fixtures/live-compilation/optimization-states/response.json";
import { deserializeCompilationTrace } from "../../src/infrastructure/serialization/CompilationTraceSerializer";
import { useTraceTabs } from "../../src/presentation/hooks/useTraceTabs";
import type { CompilationTrace } from "../../src/domain/model/compilation/CompilationTrace";

function TabHarness({ trace }: { readonly trace: CompilationTrace }) {
  const tabs = useTraceTabs(trace);
  return createElement(
    "div",
    null,
    createElement("button", { onClick: () => tabs.openOptimizationTab("Main.jack") }, "Open"),
    createElement(
      "button",
      { onClick: () => tabs.closeTraceTab("optimization:Main.jack") },
      "Close",
    ),
    createElement(
      "output",
      { "data-active": tabs.activeTraceTab?.key },
      tabs.openTraceTabs.map((tab) => tab.label).join(" | "),
    ),
  );
}

describe("Optimization tabs", () => {
  it("reuses and reopens one tab and clears it when the trace changes", async () => {
    const trace = deserializeCompilationTrace(JSON.stringify(response.trace));
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    await act(async () => root.render(createElement(TabHarness, { trace })));
    const [open, close] = container.querySelectorAll("button");
    await act(async () => {
      open.click();
      open.click();
    });
    expect(
      container.querySelector("output")?.textContent?.match(/Optimizations: Main\.jack/g),
    ).toHaveLength(1);
    expect(container.querySelector("output")?.getAttribute("data-active")).toBe(
      "optimization:Main.jack",
    );
    await act(async () => close.click());
    expect(container.querySelector("output")?.getAttribute("data-active")).toBe("source:Main.jack");
    await act(async () => open.click());
    expect(container.querySelector("output")?.getAttribute("data-active")).toBe(
      "optimization:Main.jack",
    );
    await act(async () => root.render(createElement(TabHarness, { trace: { ...trace } })));
    expect(container.querySelector("output")?.textContent).not.toContain(
      "Optimizations: Main.jack",
    );
    await act(async () => root.unmount());
    container.remove();
  });
});
