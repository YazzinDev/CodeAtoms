import type { ReactNode } from "react";
import type { CompilationDiagnostic } from "../../../application/model/CompilationDiagnostic";
import errorIconUrl from "../../assets/icons/status/error.svg";
import warningIconUrl from "../../assets/icons/status/warning.svg";
import { Button } from "../atoms/Button";
import { SvgIcon } from "../atoms/SvgIcon";
import { DialogTemplate } from "../templates/DialogTemplate";
import "./ProjectDiagnosticsDialog.css";

interface ProjectDiagnosticsDialogProps {
  readonly errorTitle: string;
  readonly errorMessage: string | null;
  readonly diagnostics: readonly CompilationDiagnostic[];
  readonly warnings: readonly CompilationDiagnostic[];
  readonly onOpenMappings: () => void;
  readonly onDismiss: () => void;
}

function DiagnosticListItem({
  severity,
  children,
}: {
  readonly severity: "error" | "warning";
  readonly children: ReactNode;
}) {
  return (
    <li>
      <SvgIcon
        iconUrl={severity === "error" ? errorIconUrl : warningIconUrl}
        size={16}
        className={`project-diagnostics__icon project-diagnostics__icon--${severity}`}
      />
      <span>{children}</span>
    </li>
  );
}

/** Keep short messages out of the tab order while making scrollable lists keyboard accessible. */
function observeMessageOverflow(list: HTMLUListElement | null) {
  if (!list) {
    return;
  }
  const observer = new ResizeObserver(() => {
    if (list.scrollHeight > list.clientHeight) {
      list.tabIndex = 0;
    } else {
      list.removeAttribute("tabindex");
    }
  });
  observer.observe(list);
  return () => observer.disconnect();
}

/** Displays project errors and compiler warnings in a dismissible modal. */
export function ProjectDiagnosticsDialog({
  errorTitle,
  errorMessage,
  diagnostics,
  warnings,
  onOpenMappings,
  onDismiss,
}: ProjectDiagnosticsDialogProps) {
  const hasErrors = Boolean(errorMessage) || diagnostics.length > 0;
  // Open the dialog only when there is a message to acknowledge.
  if (!hasErrors && warnings.length === 0) {
    return null;
  }
  const severity = hasErrors ? "error" : "warning";
  const title = hasErrors ? errorTitle : "Compilation completed with warnings";
  const hasMappingIssue = [...diagnostics, ...warnings].some(
    ({ code }) => code === "INVALID_VM_HACK_MAPPING" || code === "INCOMPLETE_VM_HACK_MAPPINGS",
  );

  function openMappings(): void {
    onDismiss();
    onOpenMappings();
  }

  return (
    <DialogTemplate
      title={title}
      className={`project-diagnostics-dialog--${severity}`}
      onClose={onDismiss}
      secondaryActions={hasMappingIssue && <Button onClick={openMappings}>Open mappings</Button>}
      actions={
        <form method="dialog">
          <Button
            appearance={hasErrors ? "danger" : "default"}
            className="project-diagnostics__dismiss"
            type="submit"
          >
            Dismiss
          </Button>
        </form>
      }
    >
      <ul ref={observeMessageOverflow} className="project-diagnostics__messages" role="list">
        {errorMessage && <DiagnosticListItem severity="error">{errorMessage}</DiagnosticListItem>}
        {diagnostics.map((diagnostic, diagnosticIndex) => (
          <DiagnosticListItem severity="error" key={`${diagnostic.code}-${diagnosticIndex}`}>
            <strong>
              {diagnostic.sourceFileName ?? "Program"}
              {diagnostic.line ? `:${diagnostic.line}:${diagnostic.column ?? 1}` : ""}
            </strong>
            : {diagnostic.message} <small>({diagnostic.code})</small>
          </DiagnosticListItem>
        ))}
        {warnings.map((warning) => (
          <DiagnosticListItem severity="warning" key={warning.code}>
            {warning.message} <small>({warning.code})</small>
          </DiagnosticListItem>
        ))}
      </ul>
    </DialogTemplate>
  );
}
