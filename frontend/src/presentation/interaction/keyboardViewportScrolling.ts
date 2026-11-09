const SCROLL_SPEED_PX_PER_SECOND = 650;
const INITIAL_SCROLL_PX = 20;

/** Scrolls a focused representation while a page key is held. */
export function installKeyboardViewportScrolling(
  keyboardTarget: HTMLElement,
  scrollViewport: HTMLElement,
): () => void {
  let animationFrame: number | null = null;
  let activeKey: string | null = null;
  let scrollAxis: "horizontal" | "vertical" = "vertical";
  let scrollDirection = 1;
  let lastFrameTime: number | null = null;

  function stopScrolling(): void {
    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
    }
    animationFrame = null;
    activeKey = null;
    lastFrameTime = null;
  }

  function scrollByDistance(distance: number): void {
    if (scrollAxis === "horizontal") {
      scrollViewport.scrollLeft += distance * scrollDirection;
    } else {
      scrollViewport.scrollTop += distance * scrollDirection;
    }
  }

  function continueScrolling(frameTime: number): void {
    if (lastFrameTime !== null) {
      // Limit long frames so a suspended tab cannot jump across the content.
      const elapsedSeconds = Math.min(frameTime - lastFrameTime, 50) / 1000;
      scrollByDistance(elapsedSeconds * SCROLL_SPEED_PX_PER_SECOND);
    }
    lastFrameTime = frameTime;
    animationFrame = requestAnimationFrame(continueScrolling);
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    if (event.key !== "PageUp" && event.key !== "PageDown") {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const nextScrollAxis = event.altKey ? "horizontal" : "vertical";
    if (activeKey === event.key && scrollAxis === nextScrollAxis) {
      return;
    }
    stopScrolling();
    activeKey = event.key;
    scrollAxis = nextScrollAxis;
    scrollDirection = event.key === "PageUp" ? -1 : 1;
    scrollByDistance(INITIAL_SCROLL_PX);
    animationFrame = requestAnimationFrame(continueScrolling);
  }

  function handleKeyUp(event: KeyboardEvent): void {
    if (event.key === activeKey || (event.key === "Alt" && scrollAxis === "horizontal")) {
      stopScrolling();
    }
  }

  keyboardTarget.addEventListener("keydown", handleKeyDown, true);
  window.addEventListener("keyup", handleKeyUp, true);
  keyboardTarget.addEventListener("blur", stopScrolling);
  window.addEventListener("blur", stopScrolling);

  return () => {
    stopScrolling();
    keyboardTarget.removeEventListener("keydown", handleKeyDown, true);
    window.removeEventListener("keyup", handleKeyUp, true);
    keyboardTarget.removeEventListener("blur", stopScrolling);
    window.removeEventListener("blur", stopScrolling);
  };
}
