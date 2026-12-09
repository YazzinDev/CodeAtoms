import { useRef } from "react";
import { explorerFocusTarget } from "../../interaction/explorerFocus";
import { Button } from "../atoms/Button";
import { HighlightLegend } from "../molecules/HighlightLegend";
import { KeyboardControls } from "../molecules/KeyboardControls";
import { DialogTemplate } from "../templates/DialogTemplate";
import "./ExplorerFooter.css";

interface ExplorerFooterProps {
  readonly showOptimizationChanges: boolean;
}

const shortcutsTitle = "Keyboard shortcuts";

/** Shows the highlight legend and opens the keyboard reference. */
export function ExplorerFooter({ showOptimizationChanges }: ExplorerFooterProps) {
  const shortcutsDialog = useRef<HTMLDialogElement>(null);
  const shortcutButton = useRef<HTMLButtonElement>(null);

  function restoreFocus(): void {
    // The browser cannot restore focus if resizing hid the footer.
    if (shortcutButton.current && !shortcutButton.current.checkVisibility()) {
      explorerFocusTarget(shortcutButton.current)?.focus();
    }
  }

  return (
    <>
      <footer className="compiler-explorer__footer" onClick={(event) => event.stopPropagation()}>
        <HighlightLegend showOptimizationChanges={showOptimizationChanges} />
        <Button
          ref={shortcutButton}
          aria-haspopup="dialog"
          onClick={() => shortcutsDialog.current?.showModal()}
        >
          {shortcutsTitle}
        </Button>
      </footer>
      <DialogTemplate
        manualOpenRef={shortcutsDialog}
        title={shortcutsTitle}
        className="explorer-shortcuts"
        onClose={restoreFocus}
        actions={
          <form method="dialog">
            <Button type="submit">Close</Button>
          </form>
        }
      >
        <KeyboardControls />
      </DialogTemplate>
    </>
  );
}
