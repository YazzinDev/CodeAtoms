// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TraceTabBar } from "../../../../src/presentation/components/organisms/TraceTabBar";
import { stubResizeObserver } from "../../support/resizeObserver";

let notifyResize: () => void;
beforeEach(() => {
  notifyResize = stubResizeObserver();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const sourceTabs = [
  { key: "main", label: "Main.jack", representations: [] },
  { key: "helper", label: "Helper.jack", representations: [] },
];

function renderOverflowingTabs(scrollLeft: number) {
  const view = render(
    <TraceTabBar
      tabs={sourceTabs}
      hiddenRepresentations={[]}
      onReopenRepresentation={vi.fn()}
      closedTabs={[]}
      activeTabKey="main"
      tabIdPrefix="tab"
      panelId="panel"
      onSelectTraceTab={vi.fn()}
      onCloseTraceTab={vi.fn((tabKey: string) => (tabKey === "main" ? "helper" : "main"))}
      onReopenTraceTab={vi.fn()}
    />,
  );
  const tabList = view.getByRole("tablist");
  const scrollBy = vi.fn();
  Object.defineProperties(tabList, {
    clientWidth: { configurable: true, value: 200 },
    scrollWidth: { configurable: true, value: 600 },
    scrollBy: { value: scrollBy },
  });
  tabList.scrollLeft = scrollLeft;
  act(notifyResize);
  return { view, tabList, scrollBy };
}

describe("Trace tab strip", () => {
  it("keeps every open tab reachable by keyboard and selects the requested tab", () => {
    const selectTab = vi.fn();
    const view = render(
      <TraceTabBar
        tabs={sourceTabs}
        hiddenRepresentations={[]}
        onReopenRepresentation={vi.fn()}
        closedTabs={[]}
        activeTabKey="main"
        tabIdPrefix="tab"
        panelId="panel"
        onSelectTraceTab={selectTab}
        onCloseTraceTab={vi.fn()}
        onReopenTraceTab={vi.fn()}
      />,
    );
    const tabs = view.getAllByRole("tab");
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, 0]);

    tabs[1].focus();
    fireEvent.click(tabs[1]);
    expect(selectTab).toHaveBeenCalledExactlyOnceWith("helper");
  });

  it("selects and focuses another tab with the arrow keys", () => {
    const selectTab = vi.fn();
    const view = render(
      <TraceTabBar
        tabs={sourceTabs}
        hiddenRepresentations={[]}
        onReopenRepresentation={vi.fn()}
        closedTabs={[]}
        activeTabKey="main"
        tabIdPrefix="tab"
        panelId="panel"
        onSelectTraceTab={selectTab}
        onCloseTraceTab={vi.fn()}
        onReopenTraceTab={vi.fn()}
      />,
    );
    const mainTab = view.getByRole("tab", { name: "Main.jack" });
    const helperTab = view.getByRole("tab", { name: "Helper.jack" });
    mainTab.focus();
    fireEvent.keyDown(mainTab, { key: "ArrowRight" });
    expect(selectTab).toHaveBeenCalledExactlyOnceWith("helper");
    expect(document.activeElement).toBe(helperTab);
  });

  it("focuses the next tab, or the previous tab when closing the last one", () => {
    const { view } = renderOverflowingTabs(0);
    fireEvent.click(view.getByRole("button", { name: "Close Main.jack tab" }));
    expect(document.activeElement).toBe(view.getByRole("tab", { name: "Helper.jack" }));
    fireEvent.click(view.getByRole("button", { name: "Close Helper.jack tab" }));
    expect(document.activeElement).toBe(view.getByRole("tab", { name: "Main.jack" }));
  });

  it("keeps tab selection and its overlaid close action independent", () => {
    // Arrange
    const selectTab = vi.fn();
    const closeTab = vi.fn();
    const clearFragmentSelection = vi.fn();
    const view = render(
      <TraceTabBar
        tabs={sourceTabs}
        hiddenRepresentations={[]}
        onReopenRepresentation={vi.fn()}
        closedTabs={[]}
        activeTabKey="main"
        tabIdPrefix="tab"
        panelId="panel"
        onSelectTraceTab={selectTab}
        onCloseTraceTab={closeTab}
        onReopenTraceTab={vi.fn()}
      />,
    );

    // Act
    fireEvent.click(view.getByRole("tab", { name: "Helper.jack" }));
    document.addEventListener("click", clearFragmentSelection);
    fireEvent.click(view.getByRole("button", { name: "Close Main.jack tab" }));
    document.removeEventListener("click", clearFragmentSelection);

    // Assert
    expect(selectTab).toHaveBeenCalledExactlyOnceWith("helper");
    expect(closeTab).toHaveBeenCalledExactlyOnceWith("main");
    expect(clearFragmentSelection).not.toHaveBeenCalled();
  });

  it("shows only scrollable edges and removes both arrows when tabs fit", () => {
    // Arrange
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { view, tabList, scrollBy } = renderOverflowingTabs(0);

    // Act
    fireEvent.click(view.getByRole("button", { name: "Scroll tabs right" }));
    expect(view.getByRole("button", { name: "Scroll tabs right" })).toBeDefined();
    tabList.scrollLeft = 400;
    fireEvent.scroll(tabList);
    const canScrollBack = view.queryByRole("button", { name: "Scroll tabs left" }) !== null;
    const canScrollForward = view.queryByRole("button", { name: "Scroll tabs right" }) !== null;
    Object.defineProperty(tabList, "clientWidth", { configurable: true, value: 600 });
    tabList.scrollLeft = 0;
    act(notifyResize);

    // Assert
    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ left: 150, behavior: "instant" });
    expect(canScrollBack).toBe(true);
    expect(canScrollForward).toBe(false);
    expect(view.queryByRole("button", { name: "Scroll tabs left" })).toBeNull();
    expect(view.queryByRole("button", { name: "Scroll tabs right" })).toBeNull();
  });

  it.each([
    {
      direction: "left",
      startingPosition: 100,
      midwayPosition: 50,
      endPosition: 0,
      distance: -150,
    },
    {
      direction: "right",
      startingPosition: 300,
      midwayPosition: 350,
      endPosition: 400,
      distance: 150,
    },
  ])(
    "hides the $direction arrow before scrolling to that edge",
    ({ direction, startingPosition, midwayPosition, endPosition, distance }) => {
      // Arrange
      const { view, tabList, scrollBy } = renderOverflowingTabs(startingPosition);
      const arrowName = `Scroll tabs ${direction}`;

      // Act
      fireEvent.click(view.getByRole("button", { name: arrowName }));

      // Assert
      expect(tabList.scrollLeft).toBe(startingPosition);
      expect(view.queryByRole("button", { name: arrowName })).toBeNull();
      expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ left: distance, behavior: "smooth" });
      tabList.scrollLeft = midwayPosition;
      fireEvent.scroll(tabList);
      expect(view.queryByRole("button", { name: arrowName })).toBeNull();
      expect(tabList.parentElement?.getAttribute(`data-overflow-${direction}`)).toBe("true");
      tabList.scrollLeft = endPosition;
      fireEvent.scroll(tabList);
      fireEvent(tabList, new Event("scrollend"));
      expect(view.queryByRole("button", { name: arrowName })).toBeNull();
      tabList.scrollLeft = startingPosition;
      fireEvent.scroll(tabList);
      expect(view.getByRole("button", { name: arrowName })).toBeDefined();
    },
  );

  it.each(["scrollend", "resize"])(
    "shows the arrow again after %s before reaching the edge",
    (finishReason) => {
      // Arrange
      const { view, tabList } = renderOverflowingTabs(300);
      fireEvent.click(view.getByRole("button", { name: "Scroll tabs right" }));
      tabList.scrollLeft = 350;
      fireEvent.scroll(tabList);

      // Act
      if (finishReason === "resize") {
        act(notifyResize);
      } else {
        fireEvent(tabList, new Event("scrollend"));
      }

      // Assert
      expect(view.getByRole("button", { name: "Scroll tabs right" })).toBeDefined();
    },
  );

  it("restores a closed tab from the shared dropdown", () => {
    // Arrange
    const reopenTab = vi.fn();
    const view = render(
      <TraceTabBar
        tabs={[sourceTabs[0]]}
        hiddenRepresentations={[]}
        onReopenRepresentation={vi.fn()}
        closedTabs={[sourceTabs[1]]}
        activeTabKey="main"
        tabIdPrefix="tab"
        panelId="panel"
        onSelectTraceTab={vi.fn()}
        onCloseTraceTab={vi.fn()}
        onReopenTraceTab={reopenTab}
      />,
    );
    const reopenButton = view.getByRole("button", { name: "Reopen tabs and representations" });
    fireEvent.keyDown(reopenButton, { key: "ArrowDown" });
    expect(document.activeElement).toBe(view.getByRole("button", { name: "Helper.jack" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(document.activeElement).toBe(reopenButton);
    expect(reopenButton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(reopenButton);

    // Act
    fireEvent.click(view.getByRole("button", { name: "Helper.jack" }));

    // Assert
    expect(reopenTab).toHaveBeenCalledExactlyOnceWith("helper");
    expect(
      view
        .getByRole("button", { name: "Reopen tabs and representations" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });
});
