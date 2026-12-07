import type { CompilationResult } from "../model/CompilationResult";
import type { CompilationSource } from "../model/CompilationSource";
import type { TargetCompiler } from "../model/TargetCompiler";
import type { VmHackMapping } from "../model/VmHackMapping";
import type { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";

export interface Compiler {
  compile(
    targetCompiler: TargetCompiler,
    sources: readonly CompilationSource[],
    signal: AbortSignal,
    enabledOptimizationRules: readonly OptimizationRule[],
    mappings: readonly VmHackMapping[],
  ): Promise<CompilationResult>;
}
