import { z } from "zod";
import { RelationApiDtoSchema } from "./RelationApiDto";
import { RepresentationApiDtoSchema } from "./RepresentationApiDto";
import { OptimizationStepApiDtoSchema } from "./OptimizationStepApiDto";

/**
 * Zod schema and DTO contract for the root compilation trace payload.
 */
export const CompilationTraceApiDtoSchema = z.object({
  representations: z.array(RepresentationApiDtoSchema),
  relations: z.array(RelationApiDtoSchema),
  optimizationSteps: z.array(OptimizationStepApiDtoSchema),
});

export type CompilationTraceApiDto = z.infer<typeof CompilationTraceApiDtoSchema>;
