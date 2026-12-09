import type { ReactNode, RefObject } from "react";
import "./Dialog.css";

interface DialogProps {
  /** Supply a ref when a control opens the dialog on demand. */
  readonly manualOpenRef?: RefObject<HTMLDialogElement | null>;
  readonly labelledBy: string;
  readonly className?: string;
  readonly children: ReactNode;
  readonly onClose: () => void;
}

function openOnMount(dialog: HTMLDialogElement | null): void {
  dialog?.showModal();
}

/** The browser manages focus and Escape while the modal is open. */
export function Dialog({
  labelledBy,
  className = "",
  children,
  onClose,
  manualOpenRef,
}: DialogProps) {
  return (
    <dialog
      ref={manualOpenRef ?? openOnMount}
      className={`ui-dialog ${className}`.trim()}
      aria-labelledby={labelledBy}
      onClose={onClose}
    >
      {children}
    </dialog>
  );
}
