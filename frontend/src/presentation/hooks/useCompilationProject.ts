import { useCallback, useEffect, useRef, useState } from "react";
import type { CompilationDiagnostic } from "../../application/model/CompilationDiagnostic";
import type { CompilationSource } from "../../application/model/CompilationSource";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import { compileJackSources } from "../../infrastructure/api/CompilationClient";
import { compiledExampleTrace } from "../../infrastructure/demo/compiledExampleTrace";

/** Opening files compiles the complete project. Failed requests leave the displayed trace intact. */
export function useCompilationProject() {
  const [trace, setTrace] = useState<CompilationTrace>(compiledExampleTrace);
  const [diagnostics, setDiagnostics] = useState<readonly CompilationDiagnostic[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const pendingRequest = useRef<AbortController | null>(null);

  useEffect(() => () => pendingRequest.current?.abort(), []);

  const cancelCompilation = useCallback((): void => {
    pendingRequest.current?.abort();
    pendingRequest.current = null;
    setBusyMessage(null);
    setDiagnostics([]);
    setErrorMessage(null);
  }, []);

  const displayTrace = useCallback(
    (selectedTrace: CompilationTrace): void => {
      cancelCompilation();
      setTrace(selectedTrace);
    },
    [cancelCompilation],
  );

  const compileJackFiles = useCallback(
    async (sourceFiles: readonly File[]): Promise<void> => {
      cancelCompilation();
      const compilationRequest = new AbortController();
      pendingRequest.current = compilationRequest;
      setDiagnostics([]);
      setErrorMessage(null);
      setBusyMessage("Opening JACK project…");
      try {
        const sourceFileNames = sourceFiles.map((sourceFile) => sourceFile.name);
        // Duplicate names would make file tabs and compiler diagnostics ambiguous.
        if (new Set(sourceFileNames).size !== sourceFileNames.length) {
          throw new Error("Choose files with distinct filenames.");
        }
        // Trace JSON has its own import action and must not be sent as JACK source.
        if (
          sourceFileNames.some((sourceFileName) => !sourceFileName.toLowerCase().endsWith(".jack"))
        ) {
          throw new Error("Choose JACK files (.jack).");
        }
        const sources: CompilationSource[] = await Promise.all(
          sourceFiles.map(async (sourceFile) => ({
            sourceFileName: sourceFile.name,
            sourceCode: await sourceFile.text(),
          })),
        );
        // A later file selection takes precedence over this file read.
        if (compilationRequest.signal.aborted) {
          return;
        }
        const compilationResult = await compileJackSources(sources, compilationRequest.signal);
        // An obsolete response must not replace the project opened after it.
        if (compilationRequest.signal.aborted) {
          return;
        }
        // Only a validated success may replace the displayed example or project.
        if (compilationResult.kind === "success") {
          setTrace(compilationResult.trace);
        } else {
          setDiagnostics(compilationResult.diagnostics);
        }
      } catch (compilationError) {
        // Cancelled requests must not overwrite errors from a newer file selection.
        if (!compilationRequest.signal.aborted) {
          setErrorMessage(
            compilationError instanceof Error
              ? compilationError.message
              : "Could not open JACK project.",
          );
        }
      } finally {
        // Only the active request may hide its loading indicator.
        if (!compilationRequest.signal.aborted) {
          setBusyMessage(null);
        }
      }
    },
    [cancelCompilation],
  );

  return {
    trace,
    diagnostics,
    errorMessage,
    busyMessage,
    cancelCompilation,
    compileJackFiles,
    displayTrace,
  };
}
