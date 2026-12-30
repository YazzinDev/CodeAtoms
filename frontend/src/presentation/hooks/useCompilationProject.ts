import { VM_HACK_PATTERNS, type VmHackMapping } from "../../application/model/VmHackMapping";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CompilationDiagnostic } from "../../application/model/CompilationDiagnostic";
import type { CompilationSource } from "../../application/model/CompilationSource";
import type { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";
import { omitMachineOutput } from "../../domain/services/omitMachineOutput";
import type { Compiler } from "../../application/ports/Compiler";
import type { ExampleRepository } from "../../application/ports/ExampleRepository";
import { TARGET_COMPILERS, type TargetCompiler } from "../../application/model/TargetCompiler";
import type { WorkspaceRepository } from "../../application/ports/WorkspaceRepository";
import { exampleWorkspace, useExampleTrace } from "./useExampleTrace";
import { useWorkspacePersistence } from "./useWorkspacePersistence";

/** Opening files compiles the complete project. Failed requests leave the displayed trace intact. */
export function useCompilationProject(
  repository: WorkspaceRepository,
  compiler: Compiler,
  exampleRepository: ExampleRepository,
  vmHackMappings: readonly VmHackMapping[],
) {
  const { startExample } = exampleRepository;
  const [workspace, setWorkspace] = useState(() => exampleWorkspace(startExample));
  const persistence = useWorkspacePersistence(repository, workspace, setWorkspace);
  const [exampleError, setExampleError] = useState<string | null>(null);
  const { selectedOptimizationRules, selectedCompiler } = workspace;
  const legacyExampleId =
    workspace.exampleId === undefined
      ? exampleRepository.resolveLegacyExampleId(workspace.trace)
      : undefined;
  const hasSavedSources = workspace.sources.length > 0;
  // Example snapshots in older workspaces are restored through the current catalog.
  const savedTrace = legacyExampleId || !hasSavedSources ? null : workspace.trace;
  const savedExampleId = workspace.exampleId ?? legacyExampleId;
  const selectedExample =
    exampleRepository.examples.find((example) => example.id === savedExampleId) ??
    (savedTrace === null ? startExample : undefined);
  const selectedExampleId = selectedExample?.id;
  const currentSources = hasSavedSources
    ? workspace.sources
    : (selectedExample ?? startExample).sources;
  const mappingsAreComplete = vmHackMappings.length === VM_HACK_PATTERNS.length;
  const isExampleTrace = selectedExampleId !== undefined || savedExampleId !== undefined;
  // Wait for storage before deciding whether any bundled example is needed.
  const exampleLoad = useExampleTrace(
    exampleRepository,
    persistence.isRestoring || savedTrace ? undefined : selectedExample,
    setWorkspace,
    setExampleError,
  );
  const { pendingExample, setPendingExample } = exampleLoad;
  const isRestoring = persistence.isRestoring || exampleLoad.isRestoring;
  const activeTrace = savedTrace ?? exampleLoad.trace;
  const trace = useMemo(
    () =>
      activeTrace && isExampleTrace && !mappingsAreComplete
        ? omitMachineOutput(activeTrace)
        : activeTrace,
    [activeTrace, isExampleTrace, mappingsAreComplete],
  );

  const compilerDefinition = TARGET_COMPILERS[selectedCompiler];
  const allSourcesMatchCompiler: boolean = currentSources.every((source) =>
    source.sourceFileName.toLowerCase().endsWith(compilerDefinition.sourceExtension),
  );
  const canApplyOptimizationRules =
    compilerDefinition.supportedOptimizations.length > 0 &&
    currentSources.length > 0 &&
    allSourcesMatchCompiler &&
    (compilerDefinition.allowsMultipleSources || currentSources.length === 1);
  const setSelectedOptimizationRules = useCallback((rules: readonly OptimizationRule[]): void => {
    // Changing checkboxes keeps the loaded sources and displayed trace. Only Apply recompiles them.
    setWorkspace((savedWorkspace) => ({ ...savedWorkspace, selectedOptimizationRules: rules }));
  }, []);
  const [diagnostics, setDiagnostics] = useState<readonly CompilationDiagnostic[]>([]);
  const [warnings, setWarnings] = useState<readonly CompilationDiagnostic[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [compilationMessage, setCompilationMessage] = useState<string | null>(null);
  const busyMessage = pendingExample
    ? `Loading example “${pendingExample.label}”…`
    : compilationMessage;
  const pendingRequest = useRef<AbortController | null>(null);

  useEffect(() => () => pendingRequest.current?.abort(), []);

  /** Clears project messages while keeping the displayed trace. */
  const dismissCompilationMessages = useCallback((): void => {
    setDiagnostics([]);
    setWarnings([]);
    setErrorMessage(null);
    setExampleError(null);
  }, []);

  const cancelCompilation = useCallback((): void => {
    pendingRequest.current?.abort();
    pendingRequest.current = null;
    setPendingExample(undefined);
    setCompilationMessage(null);
    dismissCompilationMessages();
  }, [dismissCompilationMessages, setPendingExample]);

  /** Changes the next compiler while retaining the displayed trace and Jack settings. */
  const selectCompiler = useCallback(
    (targetCompiler: TargetCompiler): void => {
      // Reselecting the active compiler must not cancel its current compilation.
      if (targetCompiler === selectedCompiler) {
        return;
      }
      cancelCompilation();
      setWorkspace((savedWorkspace) => ({ ...savedWorkspace, selectedCompiler: targetCompiler }));
    },
    [cancelCompilation, selectedCompiler],
  );

  const selectExample = useCallback(
    (exampleId: string): void => {
      const selection = exampleRepository.examples.find((candidate) => candidate.id === exampleId);
      // A stale selection must not cancel an active compilation.
      if (!selection || isRestoring) {
        return;
      }
      cancelCompilation();
      setPendingExample(selection);
    },
    [cancelCompilation, exampleRepository, isRestoring, setPendingExample],
  );

  /** Compiles sources with the selected rules and displays the resulting trace or diagnostics. */
  const compileSources = useCallback(
    async (
      sources: readonly CompilationSource[],
      targetCompiler: TargetCompiler,
      enabledOptimizationRules: readonly OptimizationRule[],
      compilationRequest: AbortController,
      exampleId: string | undefined,
    ): Promise<void> => {
      const compilationResult = await compiler.compile(
        targetCompiler,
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
          sources,
          exampleId,
          trace: compilationResult.trace,
        }));
      } else {
        setDiagnostics(compilationResult.diagnostics);
      }
    },
    [compiler, vmHackMappings],
  );

  /** File reading and recompilation share cancellation and error handling. */
  const runCompilation = useCallback(
    async (
      loadSources: () => Promise<readonly CompilationSource[]>,
      replacesSources: boolean,
    ): Promise<void> => {
      if (isRestoring) {
        return;
      }
      cancelCompilation();
      const compilationRequest = new AbortController();
      const enabledOptimizationRules = selectedOptimizationRules.filter((rule) =>
        compilerDefinition.supportedOptimizations.includes(rule),
      );
      pendingRequest.current = compilationRequest;
      setCompilationMessage(`Compiling ${compilerDefinition.sourceDescription}`);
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
        const recompilesExample =
          !replacesSources &&
          selectedExample?.sources.length === sources.length &&
          sources.every(
            (source, index) =>
              source.sourceFileName === selectedExample.sources[index].sourceFileName &&
              source.sourceCode === selectedExample.sources[index].sourceCode,
          );
        await compileSources(
          sources,
          selectedCompiler,
          enabledOptimizationRules,
          compilationRequest,
          recompilesExample ? selectedExample.id : undefined,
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
          setCompilationMessage(null);
        }
      }
    },
    [
      cancelCompilation,
      compileSources,
      selectedCompiler,
      compilerDefinition,
      selectedExample,
      selectedOptimizationRules,
      isRestoring,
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

  /** Applies the selected optimization rules to the retained sources. */
  const recompileSources = useCallback(async (): Promise<void> => {
    if (!canApplyOptimizationRules) {
      return;
    }
    await runCompilation(async () => currentSources, false);
  }, [currentSources, runCompilation, canApplyOptimizationRules]);

  return {
    isRestoring,
    trace,
    selectedExampleId,
    selectExample,
    controls: {
      selectedCompiler,
      selectedOptimizationRules,
      canApplyOptimizationRules,
      isBusy: busyMessage !== null,
      onSelectCompiler: selectCompiler,
      onSelectOptimizationRules: setSelectedOptimizationRules,
      onCompileFiles: compileFiles,
      onApplyOptimizationRules: recompileSources,
    },
    messages: {
      diagnostics,
      warnings,
      errorTitle: exampleError ? "Example unavailable" : "Compilation error",
      errorMessage: exampleError ?? errorMessage,
      onDismiss: dismissCompilationMessages,
    },
    status: {
      busyMessage,
      onCancelCompilation: cancelCompilation,
    },
  };
}
