import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { CompilationDiagnostic } from "./CompilationDiagnostic";

export type CompilationResult =
  | {
      readonly kind: "success";
      readonly trace: CompilationTrace;
      readonly warnings: readonly CompilationDiagnostic[];
    }
  | { readonly kind: "failure"; readonly diagnostics: readonly CompilationDiagnostic[] };
