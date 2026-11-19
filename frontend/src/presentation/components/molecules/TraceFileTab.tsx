import type { KeyboardEventHandler, MouseEvent } from "react";
import { Button } from "../atoms/Button";
import { CloseButton } from "../atoms/CloseButton";
import "./TraceFileTab.css";

interface TraceFileTabProps {
  readonly label: string;
  readonly tabId: string;
  readonly panelId: string;
  readonly selected: boolean;
  readonly canClose: boolean;
  readonly onSelectTraceTab: () => void;
  readonly onCloseTraceTab: () => void;
  readonly onKeyDown: KeyboardEventHandler<HTMLButtonElement>;
}

/** Selecting and closing are separate controls so closing a tab cannot activate it. */
export function TraceFileTab({
  label,
  tabId,
  panelId,
  selected,
  canClose,
  onSelectTraceTab,
  onCloseTraceTab,
  onKeyDown,
}: TraceFileTabProps) {
  /** Closes the tab without clearing the selected fragment. */
  function handleCloseTraceTab(clickEvent: MouseEvent<HTMLButtonElement>): void {
    clickEvent.stopPropagation();
    onCloseTraceTab();
  }

  return (
    <div className="compiler-explorer__file-tab" data-selected={selected}>
      <Button
        appearance="plain"
        role="tab"
        id={tabId}
        aria-controls={panelId}
        aria-selected={selected}
        onClick={(clickEvent) => {
          // Changing files keeps the selected fragment available in shared output.
          clickEvent.stopPropagation();
          onSelectTraceTab();
        }}
        onKeyDown={onKeyDown}
      >
        {label}
      </Button>
      <CloseButton
        className="compiler-explorer__file-close"
        label={`Close ${label} tab`}
        disabled={!canClose}
        onClose={handleCloseTraceTab}
      />
    </div>
  );
}
