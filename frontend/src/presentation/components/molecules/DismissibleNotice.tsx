import type { ReactNode } from "react";
import { Button } from "../atoms/Button";
import "./DismissibleNotice.css";

interface DismissibleNoticeProps {
  readonly children: ReactNode;
  readonly onDismiss: () => void;
  readonly severity: "error" | "warning";
}

/** Keeps compilation messages readable and dismissible. */
export function DismissibleNotice({ children, onDismiss, severity }: DismissibleNoticeProps) {
  return (
    <div className={`dismissible-notice dismissible-notice--${severity}`} role="alert">
      <div className="dismissible-notice__content">{children}</div>
      <Button appearance={severity === "error" ? "danger" : "default"} onClick={onDismiss}>
        Dismiss
      </Button>
    </div>
  );
}
