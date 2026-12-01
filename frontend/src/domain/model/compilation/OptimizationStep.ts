import type { RelationId } from "../relation/RelationId";
import type { RepresentationId } from "../representation/RepresentationId";

export const OptimizationRule = {
  CONSTANT_FOLDING: "CONSTANT_FOLDING",
  UNREACHABLE_CODE_ELIMINATION: "UNREACHABLE_CODE_ELIMINATION",
  CONSTANT_PROPAGATION: "CONSTANT_PROPAGATION",
  DEAD_ASSIGNMENT_ELIMINATION: "DEAD_ASSIGNMENT_ELIMINATION",
  UNUSED_VARIABLE_ELIMINATION: "UNUSED_VARIABLE_ELIMINATION",
} as const;

export type OptimizationRule = (typeof OptimizationRule)[keyof typeof OptimizationRule];

/** Links one optimization to its source states and transformation relation. */
export interface OptimizationStep {
  readonly rule: OptimizationRule;
  readonly explanation: string;
  readonly sourceFile: string;
  readonly beforeRepresentationIds: readonly RepresentationId[];
  readonly afterRepresentationIds: readonly RepresentationId[];
  readonly changeRelationId: RelationId;
}
