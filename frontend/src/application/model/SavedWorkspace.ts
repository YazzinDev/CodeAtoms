import type { CompilationSource } from "./CompilationSource";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";

/** Retains the editable source project, current rule selection and displayed compilation trace. */
export interface SavedWorkspace {
  readonly sources: readonly CompilationSource[];
  readonly selectedOptimizationRules: readonly OptimizationRule[];
  readonly trace: CompilationTrace | null;
}
