import type { Relation } from "../relation/Relation";
import type { Representation } from "../representation/Representation";
import type { OptimizationStep } from "./OptimizationStep";

export interface CompilationTrace {
  readonly representations: readonly Representation[];
  readonly relations: readonly Relation[];
  readonly optimizationSteps: readonly OptimizationStep[];
}
