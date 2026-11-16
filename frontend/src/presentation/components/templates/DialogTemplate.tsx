import { useId, type ReactNode } from "react";
import { Dialog } from "../organisms/Dialog";
import "./DialogTemplate.css";

interface DialogTemplateProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly secondaryActions: ReactNode;
  readonly actions: ReactNode;
  readonly onClose: () => void;
}

/** Arranges a modal dialog with a title, content and actions. */
export function DialogTemplate({
  title,
  children,
  secondaryActions,
  actions,
  onClose,
}: DialogTemplateProps) {
  const titleId = useId();
  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      {/* The heading gives the modal an accessible name. */}
      <h2 id={titleId} className="dialog-template__title">
        {title}
      </h2>
      {/* The caller supplies the dialog's message and controls. */}
      {children}
      {/* Supporting actions stay separate from the dialog's main choices. */}
      <div className="dialog-template__footer">
        <div className="dialog-template__secondary-actions">{secondaryActions}</div>
        <div className="dialog-template__actions">{actions}</div>
      </div>
    </Dialog>
  );
}
