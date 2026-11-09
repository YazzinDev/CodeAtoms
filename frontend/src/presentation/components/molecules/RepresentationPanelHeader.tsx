import type { MouseEvent } from "react";
import type { Stage } from "../../../domain/model/representation/Stage";
import { CloseButton } from "../atoms/CloseButton";
import "./RepresentationPanelHeader.css";

interface RepresentationPanelHeaderProps {
  readonly stage: Stage;
  readonly onHideRepresentation?: () => void;
  readonly title?: string;
}

/** Stage titles and hiding use the same controls across text and tree panels. */
export function RepresentationPanelHeader({
  stage,
  onHideRepresentation,
  title,
}: RepresentationPanelHeaderProps) {
  /** Hides the panel without clearing the selected fragment. */
  function handleHideRepresentation(clickEvent: MouseEvent<HTMLButtonElement>): void {
    clickEvent.stopPropagation();
    const closingPanel = clickEvent.currentTarget.closest(".representation-panel");
    const replacementPanel =
      closingPanel?.nextElementSibling ?? closingPanel?.previousElementSibling;
    const replacementControl = replacementPanel?.querySelector<HTMLElement>(
      '[role="listbox"], .cm-content[tabindex]',
    );
    // Keep keyboard focus in the workbench after its current control is removed.
    const replacementTab = closingPanel
      ?.closest("main")
      ?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    const headerControl = closingPanel
      ?.closest("main")
      ?.querySelector<HTMLElement>(".compiler-explorer__header button:not(:disabled)");
    (replacementControl ?? replacementTab ?? headerControl)?.focus();
    onHideRepresentation?.();
  }

  return (
    <header className="representation-panel__header">
      <div className="representation-panel__header-info">
        <h2 title={title ?? stage}>{title ?? stage}</h2>
      </div>
      {onHideRepresentation && (
        <CloseButton label={`Hide ${stage} panel`} onClose={handleHideRepresentation} />
      )}
    </header>
  );
}
