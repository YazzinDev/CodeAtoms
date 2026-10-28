import type { MouseEvent } from "react";
import { Button } from "./Button";
import "./CloseButton.css";

interface CloseButtonProps {
  readonly label: string;
  readonly className?: string;
  readonly onClose: () => void;
  readonly disabled?: boolean;
}

/** Every close action needs a readable name and must preserve the current fragment selection. */
export function CloseButton({ label, className = "", onClose, disabled }: CloseButtonProps) {
  function handleClose(clickEvent: MouseEvent<HTMLButtonElement>): void {
    // Closing a view must not reach the document's deselection listener.
    clickEvent.stopPropagation();
    onClose();
  }
  return (
    <Button
      appearance="plain"
      className={`ui-close-button ${className}`.trim()}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={handleClose}
    >
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path d="M2 2L10 10M10 2L2 10" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </Button>
  );
}
