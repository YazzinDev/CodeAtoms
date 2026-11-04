import { z } from "zod";
import { RelationDbDtoSchema } from "./RelationDbDto";
import { RepresentationDbDtoSchema } from "./RepresentationDbDto";
import { OptimizationStepDbDtoSchema } from "./OptimizationStepDbDto";

/**
 * Zod schema and DTO contract for the compilation trace stored in IndexedDB.
 */
export const CompilationTraceDbDtoSchema = z.object({
  representations: z.array(RepresentationDbDtoSchema),
  relations: z.array(RelationDbDtoSchema),
  optimizationSteps: z.array(OptimizationStepDbDtoSchema),
});

export type CompilationTraceDbDto = z.infer<typeof CompilationTraceDbDtoSchema>;
