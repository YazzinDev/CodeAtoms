import type { CompilationDiagnostic } from "../../../application/model/CompilationDiagnostic";
import "./ProjectDiagnostics.css";

interface ProjectDiagnosticsProps {
  readonly errorMessage: string | null;
  readonly diagnostics: readonly CompilationDiagnostic[];
}

/** Failed compilation explains the rejected input while the existing trace remains available. */
export function ProjectDiagnostics({ errorMessage, diagnostics }: ProjectDiagnosticsProps) {
  return (
    <>
      {errorMessage && (
        <p className="project-error" role="alert">
          Could not open project. {errorMessage}
        </p>
      )}
      {diagnostics.length > 0 && (
        <div className="project-error" role="alert">
          <p>Could not open project.</p>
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
        </div>
      )}
    </>
  );
}
