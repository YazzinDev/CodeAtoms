import type { CompilationDiagnostic } from "../../../application/model/CompilationDiagnostic";
import { DismissibleNotice } from "./DismissibleNotice";
import "./ProjectDiagnostics.css";

interface ProjectDiagnosticsProps {
  readonly errorMessage: string | null;
  readonly diagnostics: readonly CompilationDiagnostic[];
  readonly warnings: readonly CompilationDiagnostic[];
  readonly onDismiss: () => void;
}

/** Displays compiler errors and warnings alongside the workspace. */
export function ProjectDiagnostics({
  errorMessage,
  diagnostics,
  warnings,
  onDismiss,
}: ProjectDiagnosticsProps) {
  // Keep the workbench clear when there are no messages.
  if (!errorMessage && diagnostics.length === 0 && warnings.length === 0) {
    return null;
  }

  return (
    <DismissibleNotice onDismiss={onDismiss} severity={warnings.length > 0 ? "warning" : "error"}>
      <div className="project-error">
        <p>
          {warnings.length > 0 ? "Compilation completed with warnings." : "Could not open project."}
          {errorMessage ? ` ${errorMessage}` : ""}
        </p>
        {diagnostics.length > 0 && (
          <ul>
            {diagnostics.map((diagnostic, diagnosticIndex) => (
              <li key={`${diagnostic.code}-${diagnosticIndex}`}>
                <strong>
                  {diagnostic.sourceFileName ?? "Program"}
                  {diagnostic.line ? `:${diagnostic.line}:${diagnostic.column ?? 1}` : ""}
                </strong>
                : {diagnostic.message} <small>({diagnostic.code})</small>
              </li>
            ))}
          </ul>
        )}
        {warnings.length > 0 && (
          <ul>
            {warnings.map((warning) => (
              <li key={warning.code}>
                {warning.message} <small>({warning.code})</small>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DismissibleNotice>
  );
}
