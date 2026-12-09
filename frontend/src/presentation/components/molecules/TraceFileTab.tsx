import type { KeyboardEventHandler, MouseEvent } from "react";
import { Button } from "../atoms/Button";
import { SvgIcon } from "../atoms/SvgIcon";
import closeIconUrl from "../../assets/icons/controls/close.svg";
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

/** The tab has one keyboard stop and a separate pointer target for closing it. */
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
  function handleCloseTraceTab(clickEvent: MouseEvent<HTMLSpanElement>): void {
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
        tabIndex={selected ? 0 : -1}
        aria-keyshortcuts={canClose ? "Delete" : undefined}
        aria-description={canClose ? "Press Delete to close this tab." : undefined}
        onClick={(clickEvent) => {
          // Changing files keeps the selected fragment available in shared output.
          clickEvent.stopPropagation();
          onSelectTraceTab();
        }}
        onKeyDown={onKeyDown}
      >
        {label}
        {canClose && (
          <span
            className="compiler-explorer__file-close"
            aria-hidden="true"
            title={`Close ${label} tab`}
            onClick={handleCloseTraceTab}
          >
            <SvgIcon iconUrl={closeIconUrl} size={12} />
          </span>
        )}
      </Button>
    </div>
  );
}
