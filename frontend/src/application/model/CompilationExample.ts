import type { CompilationSource } from "./CompilationSource";
import type { TargetCompiler } from "./TargetCompiler";
import type { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";

export interface CompilationExample {
  readonly id: string;
  readonly label: string;
  readonly compiler: TargetCompiler;
  readonly sources: readonly CompilationSource[];
  readonly rules: readonly OptimizationRule[];
}
