import type { ReactNode } from "react";
import { Button } from "../atoms/Button";
import "./DismissibleNotice.css";

interface DismissibleNoticeProps {
  readonly children: ReactNode;
  readonly onDismiss: () => void;
}

/** Shows an error with a dismiss button below its scrollable details. */
export function DismissibleNotice({ children, onDismiss }: DismissibleNoticeProps) {
  return (
    <div className="dismissible-notice" role="alert">
      <div className="dismissible-notice__content">{children}</div>
      <Button appearance="danger" onClick={onDismiss}>
        Dismiss
      </Button>
    </div>
  );
}
