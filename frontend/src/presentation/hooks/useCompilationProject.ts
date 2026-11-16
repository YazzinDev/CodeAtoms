import type { VmHackMapping } from "../../application/model/VmHackMapping";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CompilationDiagnostic } from "../../application/model/CompilationDiagnostic";
import type { CompilationSource } from "../../application/model/CompilationSource";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";
import { compileTargetSources } from "../../infrastructure/api/CompilationClient";
import { TARGET_COMPILERS, TargetCompiler } from "../../application/model/TargetCompiler";
import { compiledExampleTrace } from "../../infrastructure/demo/compiledExampleTrace";
import type { SavedWorkspace } from "../../application/model/SavedWorkspace";
import type { WorkspaceRepository } from "../../application/ports/WorkspaceRepository";
import { useWorkspacePersistence } from "./useWorkspacePersistence";

/** Opening files compiles the complete project. Failed requests leave the displayed trace intact. */
export function useCompilationProject(
  repository: WorkspaceRepository,
  vmHackMappings: readonly VmHackMapping[],
) {
  const [workspace, setWorkspace] = useState<SavedWorkspace>({
    sources: [],
    selectedCompiler: TargetCompiler.JACK,
    selectedOptimizationRules: [...TARGET_COMPILERS[TargetCompiler.JACK].supportedOptimizations],
    trace: compiledExampleTrace,
  });
  const { sources: currentSources, selectedOptimizationRules, selectedCompiler } = workspace;
  const compilerDefinition = TARGET_COMPILERS[selectedCompiler];
  const allSourcesMatchCompiler: boolean = currentSources.every((source) =>
    source.sourceFileName.toLowerCase().endsWith(compilerDefinition.sourceExtension),
  );
  const canApplyOptimizationRules: boolean =
    compilerDefinition.supportedOptimizations.length > 0 &&
    currentSources.length > 0 &&
    allSourcesMatchCompiler;
  const trace = workspace.trace ?? compiledExampleTrace;
  const persistence = useWorkspacePersistence(repository, workspace, setWorkspace);
  const setSelectedOptimizationRules = useCallback((rules: readonly OptimizationRule[]): void => {
    // Changing checkboxes keeps the loaded sources and displayed trace. Only Apply recompiles them.
    setWorkspace((savedWorkspace) => ({ ...savedWorkspace, selectedOptimizationRules: rules }));
  }, []);
  const [diagnostics, setDiagnostics] = useState<readonly CompilationDiagnostic[]>([]);
  const [warnings, setWarnings] = useState<readonly CompilationDiagnostic[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const pendingRequest = useRef<AbortController | null>(null);

  useEffect(() => () => pendingRequest.current?.abort(), []);

  /** Clears compilation messages while keeping the current project. */
  const dismissCompilationMessages = useCallback((): void => {
    setDiagnostics([]);
    setWarnings([]);
    setErrorMessage(null);
  }, []);

  const cancelCompilation = useCallback((): void => {
    pendingRequest.current?.abort();
    pendingRequest.current = null;
    setBusyMessage(null);
    dismissCompilationMessages();
  }, [dismissCompilationMessages]);

  /** Changes the next compiler while retaining the displayed trace and Jack settings. */
  const selectCompiler = useCallback(
    (compiler: TargetCompiler): void => {
      // Reselecting the active compiler must not cancel its current compilation.
      if (compiler === selectedCompiler) {
        return;
      }
      cancelCompilation();
      setWorkspace((savedWorkspace) => ({ ...savedWorkspace, selectedCompiler: compiler }));
    },
    [cancelCompilation, selectedCompiler],
  );

  const displayTrace = useCallback(
    (selectedTrace: CompilationTrace): void => {
      cancelCompilation();
      setWorkspace((savedWorkspace) => ({
        ...savedWorkspace,
        sources: [],
        trace: selectedTrace,
      }));
    },
    [cancelCompilation],
  );

  /** Compiles sources with the selected rules and displays the resulting trace or diagnostics. */
  const compileSources = useCallback(
    async (
      sources: readonly CompilationSource[],
      compiler: TargetCompiler,
      enabledOptimizationRules: readonly OptimizationRule[],
      compilationRequest: AbortController,
    ): Promise<void> => {
      const compilationResult = await compileTargetSources(
        compiler,
        sources,
        compilationRequest.signal,
        enabledOptimizationRules,
        vmHackMappings,
      );
      // A newer request or example selection owns the display after cancellation.
      if (compilationRequest.signal.aborted) {
        return;
      }
      if (compilationResult.kind === "success") {
        setWarnings(compilationResult.warnings);
        setWorkspace((savedWorkspace) => ({
          ...savedWorkspace,
          trace: compilationResult.trace,
        }));
      } else {
        setDiagnostics(compilationResult.diagnostics);
      }
    },
    [vmHackMappings],
  );

  /** File reading and recompilation share cancellation and error handling. */
  const runCompilation = useCallback(
    async (
      loadSources: () => Promise<readonly CompilationSource[]>,
      replacesSources: boolean,
    ): Promise<void> => {
      if (persistence.isRestoring) {
        return;
      }
      cancelCompilation();
      const compilationRequest = new AbortController();
      const enabledOptimizationRules = selectedOptimizationRules.filter((rule) =>
        compilerDefinition.supportedOptimizations.includes(rule),
      );
      pendingRequest.current = compilationRequest;
      setBusyMessage(`Compiling ${compilerDefinition.sourceDescription}`);
      try {
        const sources = await loadSources();
        // A cancelled file read must not replace the current project's sources.
        if (compilationRequest.signal.aborted) {
          return;
        }
        // Keep newly loaded sources available for another compilation even if this request fails.
        if (replacesSources) {
          setWorkspace((savedWorkspace) => ({ ...savedWorkspace, sources }));
        }
        await compileSources(
          sources,
          selectedCompiler,
          enabledOptimizationRules,
          compilationRequest,
        );
      } catch (compilationError) {
        // Cancelled work must not overwrite messages belonging to a newer request.
        if (!compilationRequest.signal.aborted) {
          setErrorMessage(
            compilationError instanceof Error
              ? compilationError.message
              : "Could not compile the selected sources.",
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
    [
      cancelCompilation,
      compileSources,
      selectedCompiler,
      compilerDefinition,
      selectedOptimizationRules,
      persistence.isRestoring,
    ],
  );

  /** Reads source files for the selected compiler and retains them for recompilation. */
  const compileFiles = useCallback(
    async (sourceFiles: readonly File[]): Promise<void> => {
      await runCompilation(async () => {
        const sourceFileNames = sourceFiles.map((sourceFile) => sourceFile.name);
        // Duplicate names would make source tabs and diagnostics ambiguous.
        if (new Set(sourceFileNames).size !== sourceFileNames.length) {
          throw new Error("Choose files with distinct filenames.");
        }
        const expectedSourceDescription = compilerDefinition.allowsMultipleSources
          ? compilerDefinition.sourceDescription
          : `one ${compilerDefinition.sourceDescription}`;
        const invalidSourcesMessage = `Choose ${expectedSourceDescription} (${compilerDefinition.sourceExtension}).`;
        // Single-source compilers cannot combine multiple uploaded programs.
        if (!compilerDefinition.allowsMultipleSources && sourceFiles.length !== 1) {
          throw new Error(invalidSourcesMessage);
        }
        // Each compiler accepts only its own source files.
        if (
          sourceFileNames.some(
            (sourceFileName) =>
              !sourceFileName.toLowerCase().endsWith(compilerDefinition.sourceExtension),
          )
        ) {
          throw new Error(invalidSourcesMessage);
        }
        return Promise.all(
          sourceFiles.map(async (sourceFile) => ({
            sourceFileName: sourceFile.name,
            sourceCode: await sourceFile.text(),
          })),
        );
      }, true);
    },
    [runCompilation, compilerDefinition],
  );

  /** Applies the selected optimization rules to the retained source project. */
  const applyOptimizationRules = useCallback(async (): Promise<void> => {
    // Optimization requires supported rules and sources for the selected compiler.
    if (!canApplyOptimizationRules) {
      return;
    }
    await runCompilation(async () => currentSources, false);
  }, [currentSources, runCompilation, canApplyOptimizationRules]);

  return {
    ...persistence,
    trace,
    canApplyOptimizationRules,
    selectedCompiler,
    selectCompiler,
    selectedOptimizationRules,
    setSelectedOptimizationRules,
    applyOptimizationRules,
    diagnostics,
    warnings,
    errorMessage,
    dismissCompilationMessages,
    busyMessage,
    cancelCompilation,
    compileFiles,
    displayTrace,
  };
}
