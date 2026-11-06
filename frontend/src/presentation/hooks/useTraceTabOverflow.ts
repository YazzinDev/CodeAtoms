import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { TraceTab } from "../../application/services/TraceTabService";

/**
 * Keeps the selected tab visible and checks which edges need scroll buttons.
 * Measures the rendered tab row, including content outside its visible area.
 */
export function useTraceTabOverflow(
  traceTabs: readonly TraceTab[],
  activeTabKey: string | undefined,
) {
  const tabListRef = useRef<HTMLDivElement>(null);
  const [scrollEdges, setScrollEdges] = useState({ canScrollLeft: false, canScrollRight: false });
  const [scrollingToEdge, setScrollingToEdge] = useState<"left" | "right" | null>(null);

  const measureScrollEdges = useCallback((): void => {
    const tabList = tabListRef.current;
    // The tab bar must be on the page before its size can be measured.
    if (tabList === null) {
      return;
    }
    // clientWidth is the visible row width. scrollWidth includes the offscreen tabs.
    // scrollLeft is the distance scrolled from the start of the row.
    // Ignore differences of up to one pixel caused by browser rounding.
    const canScrollLeft = tabList.scrollLeft > 1;
    const canScrollRight = tabList.scrollLeft + tabList.clientWidth < tabList.scrollWidth - 1;
    setScrollEdges((previousEdges) =>
      previousEdges.canScrollLeft === canScrollLeft &&
      previousEdges.canScrollRight === canScrollRight
        ? previousEdges
        : { canScrollLeft, canScrollRight },
    );
  }, []);

  useLayoutEffect(() => {
    const tabList = tabListRef.current;
    // There is no tab bar to scroll or watch for size changes.
    if (tabList === null) {
      return;
    }
    const activeTabIndex = traceTabs.findIndex((traceTab) => traceTab.key === activeTabKey);
    const activeTab = tabList.querySelectorAll<HTMLElement>('[role="tab"]')[activeTabIndex];
    // Scroll only when a tab is selected. Still check the bar's scroll limits.
    if (activeTab) {
      const viewportBounds = tabList.getBoundingClientRect();
      const tabBounds = activeTab.getBoundingClientRect();
      const edgeButtonSpace = 32;
      // Leave room for the scroll arrow so it does not cover the selected tab's label.
      if (tabBounds.left < viewportBounds.left + edgeButtonSpace) {
        tabList.scrollLeft += tabBounds.left - viewportBounds.left - edgeButtonSpace;
      } else if (tabBounds.right > viewportBounds.right - edgeButtonSpace) {
        tabList.scrollLeft += tabBounds.right - viewportBounds.right + edgeButtonSpace;
      }
    }

    /** Uses the actual scroll position once scrolling ends or the layout changes. */
    function updateScrollButtonVisibility(): void {
      setScrollingToEdge(null);
      measureScrollEdges();
    }

    updateScrollButtonVisibility();
    tabList.addEventListener("scrollend", updateScrollButtonVisibility);
    // Tab label widths can change even when the visible row width stays the same.
    const resizeObserver = new ResizeObserver(updateScrollButtonVisibility);
    resizeObserver.observe(tabList);
    Array.from(tabList.children).forEach((tabElement) => resizeObserver.observe(tabElement));
    return () => {
      tabList.removeEventListener("scrollend", updateScrollButtonVisibility);
      resizeObserver.disconnect();
    };
  }, [traceTabs, activeTabKey, measureScrollEdges]);

  /**
   * Scrolls left or right while keeping some visible tabs in view.
   * Moving the row does not select another tab.
   */
  function scrollTabs(scrollDirection: "left" | "right"): void {
    const tabList = tabListRef.current;
    // Scroll only while the tab bar is on the page.
    if (tabList === null) {
      return;
    }
    // Keep a quarter of the visible area in view to help users follow the scroll.
    const scrollDistance = tabList.clientWidth * 0.75;
    const scrollOffset = scrollDirection === "left" ? -scrollDistance : scrollDistance;
    const targetScrollLeft = tabList.scrollLeft + scrollOffset;
    // At the rightmost position, the end of the content meets the visible row's right edge.
    const maximumScrollLeft = tabList.scrollWidth - tabList.clientWidth;
    // Allow one pixel for rounding when checking the requested scroll position.
    const reachesTabEdge =
      scrollDirection === "left"
        ? targetScrollLeft <= 1
        : targetScrollLeft >= maximumScrollLeft - 1;
    // Hide the destination arrow at the start of a scroll that reaches the row's edge.
    setScrollingToEdge(reachesTabEdge ? scrollDirection : null);
    // The browser stops at the row's edge if the requested distance goes beyond it.
    tabList.scrollBy({
      left: scrollOffset,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  // Fades follow the actual scroll edges. Arrows can hide before an edge is reached.
  return {
    tabListRef,
    ...scrollEdges,
    showLeftScrollButton: scrollEdges.canScrollLeft && scrollingToEdge !== "left",
    showRightScrollButton: scrollEdges.canScrollRight && scrollingToEdge !== "right",
    measureScrollEdges,
    scrollTabs,
  };
}
