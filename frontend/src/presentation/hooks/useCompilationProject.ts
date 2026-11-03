import { useCallback, useEffect, useRef, useState } from "react";
import type { CompilationDiagnostic } from "../../application/model/CompilationDiagnostic";
import type { CompilationSource } from "../../application/model/CompilationSource";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";
import { compileJackSources } from "../../infrastructure/api/CompilationClient";
import { compiledExampleTrace } from "../../infrastructure/demo/compiledExampleTrace";

/** Opening files compiles the complete project. Failed requests leave the displayed trace intact. */
export function useCompilationProject() {
  const [trace, setTrace] = useState<CompilationTrace>(compiledExampleTrace);
  const [diagnostics, setDiagnostics] = useState<readonly CompilationDiagnostic[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [currentSources, setCurrentSources] = useState<readonly CompilationSource[]>([]);
  const [selectedOptimizationRules, setSelectedOptimizationRules] = useState<
    readonly OptimizationRule[]
  >(Object.values(OptimizationRule));
  const [appliedOptimizationRules, setAppliedOptimizationRules] = useState<
    readonly OptimizationRule[] | null
  >(null);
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
      setCurrentSources([]);
      setAppliedOptimizationRules(null);
      setTrace(selectedTrace);
    },
    [cancelCompilation],
  );

  /** Compiles sources with the selected rules and displays the resulting trace or diagnostics. */
  const compileSources = useCallback(
    async (
      sources: readonly CompilationSource[],
      enabledOptimizationRules: readonly OptimizationRule[],
      compilationRequest: AbortController,
    ): Promise<void> => {
      const compilationResult = await compileJackSources(
        sources,
        compilationRequest.signal,
        enabledOptimizationRules,
      );
      // A newer request or example selection owns the display after cancellation.
      if (compilationRequest.signal.aborted) {
        return;
      }
      // Only validated success changes the trace and its applied selection.
      if (compilationResult.kind === "success") {
        setTrace(compilationResult.trace);
        setAppliedOptimizationRules(enabledOptimizationRules);
      } else {
        setDiagnostics(compilationResult.diagnostics);
      }
    },
    [],
  );

  /** File reading and recompilation share cancellation and error handling. */
  const runCompilation = useCallback(
    async (
      loadSources: () => Promise<readonly CompilationSource[]>,
      replacesSources: boolean,
    ): Promise<void> => {
      cancelCompilation();
      const compilationRequest = new AbortController();
      const enabledOptimizationRules = [...selectedOptimizationRules];
      pendingRequest.current = compilationRequest;
      setBusyMessage("Compiling JACK project�");
      try {
        const sources = await loadSources();
        // A cancelled file read must not replace the current project's sources.
        if (compilationRequest.signal.aborted) {
          return;
        }
        // New sources invalidate the previous trace association even if compilation fails.
        if (replacesSources) {
          setCurrentSources(sources);
          setAppliedOptimizationRules(null);
        }
        await compileSources(sources, enabledOptimizationRules, compilationRequest);
      } catch (compilationError) {
        // Cancelled work must not overwrite messages belonging to a newer request.
        if (!compilationRequest.signal.aborted) {
          setErrorMessage(
            compilationError instanceof Error
              ? compilationError.message
              : "Could not compile JACK project.",
          );
        }
      } finally {
        // Only the active request may clear its loading indicator.
        if (!compilationRequest.signal.aborted) {
          pendingRequest.current = null;
          setBusyMessage(null);
        }
      }
    },
    [cancelCompilation, compileSources, selectedOptimizationRules],
  );

  /** Reads and compiles JACK files, retaining their sources for recompilation. */
  const compileJackFiles = useCallback(
    async (sourceFiles: readonly File[]): Promise<void> => {
      await runCompilation(async () => {
        const sourceFileNames = sourceFiles.map((sourceFile) => sourceFile.name);
        // Duplicate names would make source tabs and diagnostics ambiguous.
        if (new Set(sourceFileNames).size !== sourceFileNames.length) {
          throw new Error("Choose files with distinct filenames.");
        }
        // Trace imports are not JACK inputs and cannot be recompiled as source.
        if (
          sourceFileNames.some((sourceFileName) => !sourceFileName.toLowerCase().endsWith(".jack"))
        ) {
          throw new Error("Choose JACK files (.jack).");
        }
        return Promise.all(
          sourceFiles.map(async (sourceFile) => ({
            sourceFileName: sourceFile.name,
            sourceCode: await sourceFile.text(),
          })),
        );
      }, true);
    },
    [runCompilation],
  );

  /** Applies the draft selection to every retained project source in one compilation. */
  const applyOptimizationRules = useCallback(async (): Promise<void> => {
    // Examples have no retained source project to compile.
    if (currentSources.length === 0) {
      return;
    }
    await runCompilation(async () => currentSources, false);
  }, [currentSources, runCompilation]);

  const hasUnappliedOptimizationRules =
    currentSources.length > 0 &&
    (appliedOptimizationRules === null ||
      selectedOptimizationRules.length !== appliedOptimizationRules.length ||
      selectedOptimizationRules.some((rule) => !appliedOptimizationRules.includes(rule)));

  return {
    trace,
    currentSourceCount: currentSources.length,
    selectedOptimizationRules,
    setSelectedOptimizationRules,
    hasUnappliedOptimizationRules,
    applyOptimizationRules,
    diagnostics,
    errorMessage,
    busyMessage,
    cancelCompilation,
    compileJackFiles,
    displayTrace,
  };
}
