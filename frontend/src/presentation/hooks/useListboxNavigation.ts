import { useRef, type FocusEvent, type KeyboardEvent } from "react";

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

/** Keeps listbox selection and focus aligned for pointer and arrow-key navigation. */
export function useListboxNavigation(
  selectedIndex: number,
  optionCount: number,
  onSelectIndex: (selectedIndex: number) => void,
) {
  const listboxRef = useRef<HTMLDivElement>(null);

  function selectWithPointer(targetIndex: number): void {
    onSelectIndex(targetIndex);
    listboxRef.current?.focus({ preventScroll: true });
  }

  function handleListboxFocus(event: FocusEvent<HTMLDivElement>): void {
    const listbox = event.currentTarget;
    // Reveal the current option on keyboard entry. Pointer selection already targets a visible row.
    if (listbox.matches(":focus-visible")) {
      scrollOptionIntoView(listbox, selectedIndex);
    }
  }

  function handleListboxKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    // Modified shortcuts remain available to the browser.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    // The selected option is already active, so Space must not scroll the list.
    if (event.key === " ") {
      event.preventDefault();
      return;
    }
    const direction =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? 1
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? -1
          : 0;
    // Only arrow keys change the selected option.
    if (direction === 0 || optionCount === 0) {
      return;
    }

    // Keep arrow navigation within the available options.
    event.preventDefault();
    const targetIndex = Math.max(0, Math.min(optionCount - 1, selectedIndex + direction));
    onSelectIndex(targetIndex);
    scrollOptionIntoView(event.currentTarget, targetIndex);
  }

  return { listboxRef, selectWithPointer, handleListboxFocus, handleListboxKeyDown };
}
