import type { Stage } from "../../../domain/model/representation/Stage";
import { CloseButton } from "../atoms/CloseButton";
import "./RepresentationPanelHeader.css";

interface RepresentationPanelHeaderProps {
  readonly stage: Stage;
  readonly onHideRepresentation?: () => void;
}

/** Stage titles and hiding use the same controls across text and tree panels. */
export function RepresentationPanelHeader({
  stage,
  onHideRepresentation,
}: RepresentationPanelHeaderProps) {
  return (
    <header className="representation-panel__header">
      <div className="representation-panel__header-info">
        <h2>{stage}</h2>
      </div>
      {onHideRepresentation && (
        <CloseButton label={`Hide ${stage} panel`} onClose={onHideRepresentation} />
      )}
    </header>
  );
}
