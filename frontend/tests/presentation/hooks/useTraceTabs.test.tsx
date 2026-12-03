// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  optimizationStatesTrace,
  osModuleTrace,
} from "../../fixtures/live-compilation/compilationTraces";
import { useTraceTabs } from "../../../src/presentation/hooks/useTraceTabs";

afterEach(cleanup);

function mountTabs() {
  return renderHook(({ compilationTrace }) => useTraceTabs(compilationTrace), {
    initialProps: { compilationTrace: optimizationStatesTrace() },
  });
}

describe("Optimization tabs", () => {
  it("provides one history tab directly after its source", () => {
    // Arrange
    const compilationTrace = optimizationStatesTrace();

    // Act
    const tabs = renderHook(() => useTraceTabs(compilationTrace));

    // Assert
    expect(tabs.result.current.openTraceTabs.map((traceTab) => traceTab.key)).toEqual([
      "source:Main.jack",
      "optimization:Main.jack",
      "source:Helper.jack",
    ]);
    expect(tabs.result.current.activeTraceTab?.key).toBe("source:Main.jack");
  });

  it("opens the next tab after closing the selected history", () => {
    // Arrange
    const tabs = mountTabs();
    act(() => tabs.result.current.selectTraceTab("optimization:Main.jack"));

    // Act
    let replacementKey: string | undefined;
    act(() => {
      replacementKey = tabs.result.current.closeTraceTab("optimization:Main.jack")?.key;
    });

    // Assert
    expect(tabs.result.current.activeTraceTab?.key).toBe("source:Helper.jack");
    expect(replacementKey).toBe(tabs.result.current.activeTraceTab?.key);
    expect(tabs.result.current.closedTraceTabs.map((traceTab) => traceTab.key)).toEqual([
      "optimization:Main.jack",
    ]);
  });

  it("opens the previous tab when closing the last tab", () => {
    const tabs = mountTabs();
    act(() => tabs.result.current.selectTraceTab("source:Helper.jack"));
    act(() => tabs.result.current.closeTraceTab("source:Helper.jack"));
    expect(tabs.result.current.activeTraceTab?.key).toBe("optimization:Main.jack");
  });

  it("keeps the selected tab when closing an inactive tab", () => {
    const tabs = mountTabs();
    let focusedTabKey: string | undefined;
    act(() => {
      focusedTabKey = tabs.result.current.closeTraceTab("optimization:Main.jack")?.key;
    });
    expect(tabs.result.current.activeTraceTab?.key).toBe("source:Main.jack");
    expect(focusedTabKey).toBe("source:Main.jack");
    expect(tabs.result.current.openTraceTabs.map((traceTab) => traceTab.key)).toEqual([
      "source:Main.jack",
      "source:Helper.jack",
    ]);
  });

  it("restores a closed history to its original position", () => {
    // Arrange
    const tabs = mountTabs();
    act(() => tabs.result.current.closeTraceTab("optimization:Main.jack"));

    // Act
    act(() => tabs.result.current.reopenTraceTab("optimization:Main.jack"));

    // Assert
    expect(tabs.result.current.activeTraceTab?.key).toBe("optimization:Main.jack");
    expect(tabs.result.current.openTraceTabs.map((traceTab) => traceTab.key)).toEqual([
      "source:Main.jack",
      "optimization:Main.jack",
      "source:Helper.jack",
    ]);
  });

  it("derives tabs and resets closed state for a replacement project", () => {
    // Arrange
    const tabs = mountTabs();
    act(() => tabs.result.current.closeTraceTab("source:Helper.jack"));

    // Act
    tabs.rerender({ compilationTrace: osModuleTrace() });

    // Assert
    expect(tabs.result.current.openTraceTabs.map((traceTab) => traceTab.key)).toEqual([
      "source:Helper.jack",
      "source:Other.jack",
    ]);
    expect(tabs.result.current.activeTraceTab?.key).toBe("source:Helper.jack");
    expect(tabs.result.current.closedTraceTabs).toEqual([]);
  });
});
