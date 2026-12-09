import type { MouseEventHandler } from "react";
import { CloseButton } from "../atoms/CloseButton";
import "./RepresentationPanelHeader.css";

interface RepresentationPanelHeaderProps {
  readonly headingId: string;
  readonly displayName: string;
  readonly onHideRepresentation?: MouseEventHandler<HTMLButtonElement>;
}

/** Labels its viewer and offers the hide action for closable representations. */
export function RepresentationPanelHeader({
  headingId,
  displayName,
  onHideRepresentation,
}: RepresentationPanelHeaderProps) {
  return (
    <header className="representation-panel__header">
      <h2 id={headingId} title={displayName}>
        {displayName}
      </h2>
      {onHideRepresentation && (
        <CloseButton
          tabIndex={-1}
          label={`Hide ${displayName} panel`}
          onClose={onHideRepresentation}
        />
      )}
    </header>
  );
}
