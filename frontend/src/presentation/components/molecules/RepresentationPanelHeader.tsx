import type { ReactNode } from "react";
import type { Stage } from "../../../domain/model/representation/Stage";
import { CloseButton } from "../atoms/CloseButton";
import "./RepresentationPanelHeader.css";

interface RepresentationPanelHeaderProps {
  readonly stage: Stage;
  readonly onHideRepresentation?: () => void;
  readonly headerAction?: ReactNode;
  readonly title?: string;
}

/** Stage titles and hiding use the same controls across text and tree panels. */
export function RepresentationPanelHeader({
  stage,
  onHideRepresentation,
  headerAction,
  title,
}: RepresentationPanelHeaderProps) {
  return (
    <header className="representation-panel__header">
      <div className="representation-panel__header-info">
        <h2>{title ?? stage}</h2>
        {headerAction}
      </div>
      {onHideRepresentation && (
        <CloseButton label={`Hide ${stage} panel`} onClose={onHideRepresentation} />
      )}
    </header>
  );
}
