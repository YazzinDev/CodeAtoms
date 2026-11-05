// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { optimizationStatesTrace } from "../../fixtures/live-compilation/compilationTraces";
import { useTraceTabs } from "../../../src/presentation/hooks/useTraceTabs";

afterEach(cleanup);

function mountTabs() {
  const trace = optimizationStatesTrace();
  return renderHook(({ compilationTrace }) => useTraceTabs(compilationTrace), {
    initialProps: { compilationTrace: trace },
  });
}

describe("Optimization tabs", () => {
  it("reuses one class tab when it is opened twice", () => {
    // Arrange
    const tabs = mountTabs();
    act(() => tabs.result.current.openOptimizationTab("Main.jack"));

    // Act
    act(() => tabs.result.current.openOptimizationTab("Main.jack"));

    // Assert
    expect(
      tabs.result.current.openTraceTabs.filter((tab) => tab.key === "optimization:Main.jack"),
    ).toHaveLength(1);
    expect(tabs.result.current.activeTraceTab?.key).toBe("optimization:Main.jack");
  });

  it("returns to the source tab after closing its optimization tab", () => {
    // Arrange
    const tabs = mountTabs();
    act(() => tabs.result.current.openOptimizationTab("Main.jack"));

    // Act
    act(() => tabs.result.current.closeTraceTab("optimization:Main.jack"));

    // Assert
    expect(tabs.result.current.activeTraceTab?.key).toBe("source:Main.jack");
    expect(tabs.result.current.openTraceTabs.map((tab) => tab.key)).not.toContain(
      "optimization:Main.jack",
    );
  });

  it("reopens a closed optimization tab", () => {
    // Arrange
    const tabs = mountTabs();
    act(() => tabs.result.current.openOptimizationTab("Main.jack"));
    act(() => tabs.result.current.closeTraceTab("optimization:Main.jack"));

    // Act
    act(() => tabs.result.current.openOptimizationTab("Main.jack"));

    // Assert
    expect(tabs.result.current.activeTraceTab?.key).toBe("optimization:Main.jack");
  });

  it("clears optimization tabs when a new trace replaces the current trace", () => {
    // Arrange
    const tabs = mountTabs();
    act(() => tabs.result.current.openOptimizationTab("Main.jack"));
    const replacementTrace = optimizationStatesTrace();

    // Act
    tabs.rerender({ compilationTrace: replacementTrace });

    // Assert
    expect(tabs.result.current.openTraceTabs.map((tab) => tab.key)).not.toContain(
      "optimization:Main.jack",
    );
    expect(tabs.result.current.activeTraceTab?.key).toBe("source:Main.jack");
  });
});
