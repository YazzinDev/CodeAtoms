import { useRef } from "react";
import { Button } from "../atoms/Button";
import { CloseButton } from "../atoms/CloseButton";
import { DialogTemplate } from "../templates/DialogTemplate";
import "./MappingHelpButton.css";

/** Opens the template examples without displacing the editor. */
export function MappingHelpButton() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button ref={buttonRef} aria-haspopup="dialog" onClick={() => dialogRef.current?.showModal()}>
        How to use
      </Button>
      <DialogTemplate
        title="How to use"
        manualOpenRef={dialogRef}
        className="mapping-help-dialog"
        onClose={() => buttonRef.current?.focus()}
        actions={
          <form method="dialog">
            <Button appearance="primary" type="submit">
              Close
            </Button>
          </form>
        }
      >
        <CloseButton label="Close help" onClose={() => dialogRef.current?.close()} />
        <p>
          Write one Hack instruction per line. Use the placeholders from the selected VM command for
          its operands.
        </p>
        <h3>Constant values</h3>
        <p>
          For <code>push constant {"{value}"}</code>, use <code>{"@{value}"}</code> to reference the
          operand.
        </p>
        <pre>{"@{value} → @7"}</pre>
        <h3>Static variables</h3>
        <p>
          Use <code>{"{class}"}</code> for the current class and <code>{"{index}"}</code> for the
          variable index.
        </p>
        <pre>{"@{class}.{index} → @Main.0"}</pre>
      </DialogTemplate>
    </>
  );
}
