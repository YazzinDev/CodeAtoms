import { useLayoutEffect, useRef, useState } from "react";

/** Collapses the header when its full controls cannot fit on one line. */
export function useCompactHeader() {
  const headerRef = useRef<HTMLElement>(null);
  const [isCompact, setIsCompact] = useState(false);

  useLayoutEffect(() => {
    const header = headerRef.current;
    // The header must be mounted before its width can be read.
    if (header === null) {
      return;
    }

    /** Compares the available width with the full header, including hidden menu controls. */
    const measureHeader = (): void => {
      const headerWidth = header.getBoundingClientRect().width;
      // Ignore an unmeasured or hidden header.
      if (headerWidth === 0) {
        return;
      }
      setIsCompact(measureRequiredSingleRowHeaderWidth(header) > headerWidth);
    };

    measureHeader();
    const resizeObserver = new ResizeObserver(measureHeader);
    resizeObserver.observe(header);
    const contentObserver = new MutationObserver(measureHeader);
    contentObserver.observe(header, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["data-desktop-label"],
    });
    document.fonts?.addEventListener("loadingdone", measureHeader);
    return () => {
      resizeObserver.disconnect();
      contentObserver.disconnect();
      document.fonts?.removeEventListener("loadingdone", measureHeader);
    };
  }, []);

  return { headerRef, isCompact };
}

/**
 * Measures the width needed for one row using a hidden copy of the header and its contents.
 * The copy sizes itself to fit its contents, gaps and padding without wrapping.
 * The visible header keeps its layout, focus and open sections.
 */
function measureRequiredSingleRowHeaderWidth(header: HTMLElement): number {
  const measurementHeader = header.cloneNode(true) as HTMLElement;
  measurementHeader.classList.add("compiler-explorer__header--measurement");
  measurementHeader.dataset.compact = "false";
  measurementHeader.inert = true;
  measurementHeader.setAttribute("aria-hidden", "true");
  measurementHeader.querySelector(".compiler-explorer__menu-button")?.remove();

  // Desktop controls include the picker labels and selected values instead of section names.
  measurementHeader
    .querySelectorAll<HTMLElement>(".compiler-explorer__controls, .labeled-select label")
    .forEach((headerControl) => {
      headerControl.hidden = false;
    });
  measurementHeader.querySelectorAll(".ui-dropdown--inline").forEach((inlineDropdown) => {
    inlineDropdown.classList.remove("ui-dropdown--inline");
  });
  measurementHeader
    .querySelectorAll<HTMLElement>("[data-desktop-label]")
    .forEach((dropdownLabel) => {
      dropdownLabel.textContent = dropdownLabel.dataset.desktopLabel ?? "";
    });

  // Copied controls must not duplicate the live controls' document IDs.
  measurementHeader.querySelectorAll("[id]").forEach((headerControl) => {
    headerControl.removeAttribute("id");
  });
  header.after(measurementHeader);
  try {
    return measurementHeader.getBoundingClientRect().width;
  } finally {
    measurementHeader.remove();
  }
}
