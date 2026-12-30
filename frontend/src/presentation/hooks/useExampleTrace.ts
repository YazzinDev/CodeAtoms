import { useEffect, useState } from "react";
import type { CompilationExample } from "../../application/model/CompilationExample";
import type { SavedWorkspace } from "../../application/model/SavedWorkspace";
import type { ExampleRepository } from "../../application/ports/ExampleRepository";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";

/** An example is stored by ID so its bundled trace need not be written to the workspace. */
export function exampleWorkspace(example: CompilationExample): SavedWorkspace {
  return {
    sources: example.sources,
    selectedCompiler: example.compiler,
    selectedOptimizationRules: example.rules,
    exampleId: example.id,
    trace: null,
  };
}

/** Keeps the current project visible until its replacement has loaded successfully. */
export function useExampleTrace(
  exampleRepository: ExampleRepository,
  exampleToRestore: CompilationExample | undefined,
  setWorkspace: (workspace: SavedWorkspace) => void,
  setErrorMessage: (message: string) => void,
) {
  const [snapshot, setSnapshot] = useState<{ id: string; trace: CompilationTrace | null }>();
  const [pendingExample, setPendingExample] = useState<CompilationExample>();
  const isRestoring = exampleToRestore !== undefined && exampleToRestore.id !== snapshot?.id;
  const requestedExample = pendingExample ?? (isRestoring ? exampleToRestore : undefined);

  useEffect(() => {
    // A saved compilation or an already loaded example needs no download.
    if (!requestedExample) {
      return;
    }
    let cancelled = false;
    const { id, label } = requestedExample;
    void exampleRepository.loadExampleTrace(id).then(
      (trace) => {
        // A later selection or compilation owns the workspace.
        if (cancelled) {
          return;
        }
        setSnapshot({ id, trace });
        // Restoration keeps saved sources and optimization choices, including failed uploads.
        if (pendingExample) {
          setWorkspace(exampleWorkspace(pendingExample));
          setPendingExample(undefined);
        }
      },
      () => {
        if (cancelled) {
          return;
        }
        // A failed startup must leave the controls available for another selection.
        if (!pendingExample) {
          setSnapshot({ id, trace: null });
        }
        setPendingExample(undefined);
        setErrorMessage(`Could not load the example “${label}”. Please try again.`);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [exampleRepository, requestedExample, pendingExample, setWorkspace, setErrorMessage]);

  return {
    trace: snapshot?.trace ?? null,
    isRestoring,
    pendingExample,
    setPendingExample,
  };
}
