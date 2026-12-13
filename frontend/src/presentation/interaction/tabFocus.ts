import type { RelatedFragments } from "../hooks/useRelatedFragmentIds";

// Blur clears the keyboard preview before the destination receives focus.
const tabOrigins = new WeakMap<KeyboardEvent, RelatedFragments>();

export function rememberTabOrigin(event: KeyboardEvent, relations: RelatedFragments): void {
  tabOrigins.set(event, relations);
}

/** Distinguishes Tab and Shift+Tab from pointer focus and focus restored after hiding a panel. */
export function installTabFocus(
  element: HTMLElement,
  onEnter: (origin?: RelatedFragments) => void,
): () => void {
  const document = element.ownerDocument;
  let tabEvent: KeyboardEvent | undefined;
  function handleKeyDown(event: KeyboardEvent): void {
    tabEvent =
      event.key === "Tab" && !event.altKey && !event.metaKey && !event.ctrlKey ? event : undefined;
  }
  function reset(): void {
    tabEvent = undefined;
  }
  function handleFocus(): void {
    if (tabEvent) {
      const origin = tabOrigins.get(tabEvent);
      reset();
      onEnter(origin);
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
