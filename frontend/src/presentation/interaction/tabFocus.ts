/** Distinguishes Tab and Shift+Tab from pointer focus and focus restored after hiding a panel. */
export function installTabFocus(element: HTMLElement, onEnter: () => void): () => void {
  const document = element.ownerDocument;
  let tabPressed = false;
  function handleKeyDown(event: KeyboardEvent): void {
    tabPressed = event.key === "Tab" && !event.altKey && !event.metaKey && !event.ctrlKey;
  }
  function reset(): void {
    tabPressed = false;
  }
  function handleFocus(): void {
    if (tabPressed) {
      reset();
      onEnter();
    }
  }
  document.addEventListener("keydown", handleKeyDown, true);
  document.addEventListener("keyup", reset, true);
  document.addEventListener("pointerdown", reset, true);
  element.addEventListener("focus", handleFocus);
  return () => {
    document.removeEventListener("keydown", handleKeyDown, true);
    document.removeEventListener("keyup", reset, true);
    document.removeEventListener("pointerdown", reset, true);
    element.removeEventListener("focus", handleFocus);
  };
}
