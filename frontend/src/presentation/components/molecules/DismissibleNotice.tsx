import { CloseButton } from "../atoms/CloseButton";
import "./DismissibleNotice.css";

interface DismissibleNoticeProps {
  readonly message: string;
  readonly onDismiss: () => void;
}

/** Import errors stay visible until dismissed or replaced by a successful import. */
export function DismissibleNotice({ message, onDismiss }: DismissibleNoticeProps) {
  return (
    <div className="dismissible-notice" role="alert">
      <span>{message}</span>
      <CloseButton label="Dismiss error banner" onClose={onDismiss} />
    </div>
  );
}
