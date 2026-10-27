import { z } from "zod";
import { RelationDtoSchema } from "./RelationDto";
import { RepresentationDtoSchema } from "./RepresentationDto";

/**
 * Zod schema and DTO contract for the root compilation trace payload.
 */
export const CompilationTraceDtoSchema = z.object({
  representations: z.array(RepresentationDtoSchema),
  relations: z.array(RelationDtoSchema),
});

export type CompilationTraceDto = z.infer<typeof CompilationTraceDtoSchema>;
