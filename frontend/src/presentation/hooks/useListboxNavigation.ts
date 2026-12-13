import { useRef, type FocusEvent, type KeyboardEvent } from "react";

const PREFIX_TIMEOUT_MS = 700;

function scrollOptionIntoView(listbox: HTMLDivElement, optionIndex: number): void {
  const option = listbox.querySelectorAll<HTMLElement>('[role="option"]')[optionIndex];
  if (option === undefined) {
    return;
  }

  const listBounds = listbox.getBoundingClientRect();
  const optionBounds = option.getBoundingClientRect();

  // Leave room for the focus ring when scrolling the selected option into view.
  if (optionBounds.top - 4 < listBounds.top) {
    listbox.scrollTop -= listBounds.top - optionBounds.top + 4;
  } else if (optionBounds.bottom + 4 > listBounds.bottom) {
    listbox.scrollTop += optionBounds.bottom - listBounds.bottom + 4;
  }
}

/** Keeps the active option visible during pointer, keyboard and prefix navigation. */
export function useListboxNavigation(
  selectedIndex: number,
  labels: readonly string[],
  onSelectIndex: (selectedIndex: number) => void,
) {
  const listboxRef = useRef<HTMLDivElement>(null);
  const search = useRef({ prefix: "", lastKeyTime: 0 });

  function selectWithPointer(targetIndex: number): void {
    search.current.prefix = "";
    onSelectIndex(targetIndex);
    listboxRef.current?.focus({ preventScroll: true });
  }

  function handleListboxFocus(event: FocusEvent<HTMLDivElement>): void {
    search.current.prefix = "";
    const listbox = event.currentTarget;
    // Reveal the current option on keyboard entry. Pointer selection already targets a visible row.
    if (listbox.matches(":focus-visible")) {
      scrollOptionIntoView(listbox, selectedIndex);
    }
  }

  function findPrefix(key: string, time: number): number {
    const previous = search.current;
    const prefix = time - previous.lastKeyTime < PREFIX_TIMEOUT_MS ? previous.prefix : "";
    const letter = key.toLowerCase();
    // Repeating a letter cycles through matches. More letters refine the current match.
    const refine = prefix !== "" && prefix !== letter;
    const query = refine ? prefix + letter : letter;
    const start = refine ? selectedIndex : selectedIndex + 1;
    for (let offset = 0; offset < labels.length; offset++) {
      const index = (start + offset) % labels.length;
      if (labels[index].toLowerCase().startsWith(query)) {
        search.current = { prefix: query, lastKeyTime: time };
        return index;
      }
    }
    // A miss must not block the next search until the timeout expires.
    search.current.prefix = "";
    return -1;
  }

  function handleListboxKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    // Modified shortcuts remain available to the browser.
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.nativeEvent.isComposing ||
      labels.length === 0
    ) {
      return;
    }
    if (event.key.length === 1) {
      const match = findPrefix(event.key, event.timeStamp);
      // Space can extend a command like "push local" without scrolling the list.
      if (match >= 0 || event.key === " ") {
        event.preventDefault();
      }
      if (match >= 0) {
        onSelectIndex(match);
        scrollOptionIntoView(event.currentTarget, match);
      }
      return;
    }
    if (event.shiftKey) {
      return;
    }
    search.current.prefix = "";
    const targets: Record<string, number> = {
      Home: 0,
      End: labels.length - 1,
      ArrowDown: selectedIndex + 1,
      ArrowRight: selectedIndex + 1,
      ArrowUp: selectedIndex - 1,
      ArrowLeft: selectedIndex - 1,
    };
    if (targets[event.key] === undefined) {
      return;
    }

    // Keep arrow navigation within the available options.
    event.preventDefault();
    const targetIndex = Math.max(0, Math.min(labels.length - 1, targets[event.key]));
    onSelectIndex(targetIndex);
    scrollOptionIntoView(event.currentTarget, targetIndex);
  }

  return { listboxRef, selectWithPointer, handleListboxFocus, handleListboxKeyDown };
}
