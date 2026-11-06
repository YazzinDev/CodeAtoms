import type { CompilationDiagnostic } from "../../../application/model/CompilationDiagnostic";
import { DismissibleNotice } from "./DismissibleNotice";
import "./ProjectDiagnostics.css";

interface ProjectDiagnosticsProps {
  readonly errorMessage: string | null;
  readonly diagnostics: readonly CompilationDiagnostic[];
  readonly onDismiss: () => void;
}

/** Failed compilation explains the rejected input while the existing trace remains available. */
export function ProjectDiagnostics({
  errorMessage,
  diagnostics,
  onDismiss,
}: ProjectDiagnosticsProps) {
  // Keep the workbench clear when there are no errors.
  if (!errorMessage && diagnostics.length === 0) {
    return null;
  }

  return (
    <DismissibleNotice onDismiss={onDismiss}>
      <div className="project-error">
        <p>Could not open project.{errorMessage ? ` ${errorMessage}` : ""}</p>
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
      </div>
    </DismissibleNotice>
  );
}
