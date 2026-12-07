import type { CompilationSource } from "./CompilationSource";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";
import type { TargetCompiler } from "./TargetCompiler";

/** Retains source files, compiler and rule selections, and the displayed compilation trace. */
export interface SavedWorkspace {
  readonly sources: readonly CompilationSource[];
  readonly selectedCompiler: TargetCompiler;
  readonly selectedOptimizationRules: readonly OptimizationRule[];
  readonly exampleId?: string;
  readonly trace: CompilationTrace | null;
}
