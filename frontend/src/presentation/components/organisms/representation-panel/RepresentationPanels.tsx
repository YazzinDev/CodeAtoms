import {
  useId,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { RepresentationPanelHeader } from "../../molecules/RepresentationPanelHeader";
import { IconButton } from "../../atoms/IconButton";
import { SvgIcon } from "../../atoms/SvgIcon";
import chevronLeftIconUrl from "../../../assets/icons/navigation/chevron-left.svg";
import chevronRightIconUrl from "../../../assets/icons/navigation/chevron-right.svg";
import { SelectionDropdown } from "../../molecules/dropdown/SelectionDropdown";
import type { SelectChoice } from "../../molecules/dropdown/SelectionDropdown";
import "./representationPanels.css";

interface RepresentationPanelsProps<PanelChoice extends SelectChoice<string>> {
  readonly label: string;
  readonly choices: readonly PanelChoice[];
  readonly preparedChoices?: readonly PanelChoice[];
  readonly onHideRepresentation?: (representationId: string) => void;
  readonly children: (panelChoice: PanelChoice, headingId: string, hidden: boolean) => ReactNode;
}

/** Keeps panels readable and provides direct access to views outside the visible row. */
export function RepresentationPanels<PanelChoice extends SelectChoice<string>>({
  label,
  choices,
  preparedChoices = choices,
  children: renderViewer,
  onHideRepresentation,
}: RepresentationPanelsProps<PanelChoice>) {
  const panelsRef = useRef<HTMLDivElement>(null);
  const requestedScrollLeftRef = useRef<number | null>(null);
  const selectionId = useId();
  const [selectedPanelId, setSelectedPanelId] = useState(choices[0]?.value ?? "");
  const [hasOverflow, setHasOverflow] = useState(false);
  const selectedPanelIndex = Math.max(
    0,
    choices.findIndex((choice) => choice.value === selectedPanelId),
  );

  function panelHeadingId(panelChoice: PanelChoice): string {
    return `${selectionId}-heading-${encodeURIComponent(panelChoice.value)}`;
  }

  useLayoutEffect(() => {
    const panels = panelsRef.current;
    // The row must be mounted before its visible panels can be measured.
    if (panels === null) {
      return;
    }
    const panelElements = panels.querySelectorAll<HTMLElement>(":scope > section:not([hidden])");

    /** Shows navigation when the panels extend beyond the visible row. */
    const measureOverflow = (): void => {
      // Compare the whole panel row with its visible width, not the code width inside a panel.
      // Allow one pixel for browser rounding when checking the scroll limits.
      setHasOverflow(panels.scrollWidth - panels.clientWidth > 1);
    };

    /** Follows manual scrolling without replacing an explicitly chosen representation. */
    const selectVisiblePanel = (): void => {
      // A requested panel remains selected even when the row reaches its scroll limit.
      if (requestedScrollLeftRef.current !== null) {
        return;
      }
      let panelIndex = 0;
      let nearestDistance = Number.POSITIVE_INFINITY;
      for (const [candidateIndex, panel] of panelElements.entries()) {
        // Both positions are measured from the row's start, locating the nearest left panel edge.
        const distance = Math.abs(panel.offsetLeft - panels.scrollLeft);
        // The closest panel names the view reached by scrolling.
        if (distance < nearestDistance) {
          nearestDistance = distance;
          panelIndex = candidateIndex;
        }
      }
      setSelectedPanelId(choices[panelIndex]?.value ?? "");
    };

    /** Allows manual scrolling to select a panel after an animation ends or is interrupted. */
    const clearRequestedScroll = (): void => {
      requestedScrollLeftRef.current = null;
    };

    setSelectedPanelId((previousPanelId) =>
      choices.some((choice) => choice.value === previousPanelId)
        ? previousPanelId
        : (choices[0]?.value ?? ""),
    );
    measureOverflow();
    panels.addEventListener("scroll", selectVisiblePanel);
    panels.addEventListener("scrollend", clearRequestedScroll);
    panels.addEventListener("wheel", clearRequestedScroll, { passive: true });
    panels.addEventListener("pointerdown", clearRequestedScroll);
    panels.addEventListener("keydown", clearRequestedScroll);
    const resizeObserver = new ResizeObserver(measureOverflow);
    resizeObserver.observe(panels);
    panelElements.forEach((panel) => resizeObserver.observe(panel));
    return () => {
      panels.removeEventListener("scroll", selectVisiblePanel);
      panels.removeEventListener("scrollend", clearRequestedScroll);
      panels.removeEventListener("wheel", clearRequestedScroll);
      panels.removeEventListener("pointerdown", clearRequestedScroll);
      panels.removeEventListener("keydown", clearRequestedScroll);
      resizeObserver.disconnect();
      clearRequestedScroll();
    };
  }, [choices]);

  /** Selects the requested panel and scrolls toward it without moving the surrounding page. */
  const showPanel = useCallback(
    (panelIndex: number): void => {
      const panels = panelsRef.current;
      const targetPanel = panels?.querySelectorAll<HTMLElement>(":scope > section:not([hidden])")[
        panelIndex
      ];
      // Only mounted panels can be selected and scrolled into view.
      if (panels === null || targetPanel === undefined) {
        return;
      }
      setSelectedPanelId(choices[panelIndex].value);
      // Align the panel's left edge with the visible row's left edge, up to the scroll limit.
      // Several panels can share the same reachable position near the end of a wide row.
      const targetScrollLeft = Math.min(
        targetPanel.offsetLeft,
        Math.max(0, panels.scrollWidth - panels.clientWidth),
      );
      requestedScrollLeftRef.current = targetScrollLeft;
      panels.scrollTo({
        left: targetScrollLeft,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    },
    [choices],
  );

  useLayoutEffect(() => {
    function handlePanelShortcut(event: KeyboardEvent): void {
      const panels = panelsRef.current;
      if (
        panels === null ||
        panels.closest("[hidden]") !== null ||
        !hasOverflow ||
        !event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        (event.key !== "PageUp" && event.key !== "PageDown")
      ) {
        return;
      }
      const focusedElement = document.activeElement;
      // A focused dialog owns keyboard input while it covers the workbench.
      if (focusedElement?.closest("dialog[open]")) {
        return;
      }
      if (
        focusedElement instanceof HTMLElement &&
        panels.contains(focusedElement) &&
        focusedElement.closest(".representation-tree-viewport, .cm-content") !== null
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) {
        showPanel(selectedPanelIndex + (event.key === "PageDown" ? 1 : -1));
      }
    }

    window.addEventListener("keydown", handlePanelShortcut, true);
    return () => window.removeEventListener("keydown", handlePanelShortcut, true);
  }, [hasOverflow, selectedPanelIndex, showPanel]);

  /** Keeps focus on a visible view or the file navigation when its close button disappears. */
  function hideRepresentation(clickEvent: MouseEvent<HTMLButtonElement>, panelIndex: number): void {
    clickEvent.stopPropagation();
    const panelElements = panelsRef.current?.querySelectorAll<HTMLElement>(
      ":scope > section:not([hidden])",
    );
    const adjacentPanel = panelElements?.[panelIndex + 1] ?? panelElements?.[panelIndex - 1];
    const adjacentViewer = adjacentPanel?.querySelector<HTMLElement>(
      '[role="listbox"], .cm-content[tabindex]',
    );
    const explorer = clickEvent.currentTarget.closest("main");
    const activeFileTab = explorer?.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]',
    );
    const headerButton = explorer?.querySelector<HTMLElement>(
      ".compiler-explorer__header button:not(:disabled)",
    );
    (adjacentViewer ?? activeFileTab ?? headerButton)?.focus();
    onHideRepresentation?.(choices[panelIndex].value);
  }

  return (
    <div className="representation-panel-strip" role="region" aria-label={label}>
      {hasOverflow && choices.length > 1 && (
        <div
          className="representation-panels__navigation"
          role="group"
          aria-label="Representations"
          onClick={(clickEvent) => clickEvent.stopPropagation()}
        >
          <IconButton
            label="Previous representation"
            disabled={selectedPanelIndex === 0}
            onClick={() => showPanel(selectedPanelIndex - 1)}
          >
            <SvgIcon iconUrl={chevronLeftIconUrl} size={16} />
          </IconButton>
          <SelectionDropdown
            inputId={selectionId}
            accessibleLabel="Show representation"
            value={choices[selectedPanelIndex]?.value ?? ""}
            choices={choices}
            onValueChange={(representationId) =>
              showPanel(choices.findIndex((choice) => choice.value === representationId))
            }
          />
          <IconButton
            label="Next representation"
            disabled={selectedPanelIndex === choices.length - 1}
            onClick={() => showPanel(selectedPanelIndex + 1)}
          >
            <SvgIcon iconUrl={chevronRightIconUrl} size={16} />
          </IconButton>
        </div>
      )}
      <div
        className="representation-panels"
        ref={panelsRef}
        style={{ "--panel-count": choices.length || 1 } as CSSProperties}
      >
        {preparedChoices.map((panelChoice) =>
          renderViewer(panelChoice, panelHeadingId(panelChoice), !choices.includes(panelChoice)),
        )}
        {choices.map((panelChoice, panelIndex) => (
          <RepresentationPanelHeader
            key={panelChoice.value}
            headingId={panelHeadingId(panelChoice)}
            displayName={panelChoice.label}
            onHideRepresentation={
              onHideRepresentation && ((clickEvent) => hideRepresentation(clickEvent, panelIndex))
            }
          />
        ))}
      </div>
    </div>
  );
}
