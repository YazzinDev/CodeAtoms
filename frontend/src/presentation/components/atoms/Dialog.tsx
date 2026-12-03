import { useEffect, useRef, type ReactNode } from "react";
import "./Dialog.css";

interface DialogProps {
  readonly labelledBy: string;
  readonly className?: string;
  readonly children: ReactNode;
  readonly onClose: () => void;
}

/** Opens a labelled modal containing the supplied components. */
export function Dialog({ labelledBy, className = "", children, onClose }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    // The browser manages focus and Escape while the modal is open.
    dialogRef.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className={`ui-dialog ${className}`.trim()}
      aria-labelledby={labelledBy}
      onClose={onClose}
    >
      {children}
    </dialog>
  );
}
