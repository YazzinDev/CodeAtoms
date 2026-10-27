import { z } from "zod";
import { Stage } from "../../domain/model/representation/Stage";
import { FragmentDtoSchema } from "./FragmentDto";
import { RepresentationContentDtoSchema } from "./RepresentationContentDto";

/**
 * Zod schema matching the Stage domain enum.
 */
export const StageDtoSchema = z.enum(Stage);
export type StageDto = z.infer<typeof StageDtoSchema>;

/**
 * Zod schema and DTO contract for a representation within the compilation pipeline.
 */
export const RepresentationDtoSchema = z.object({
  id: z.string(),
  sourceFile: z
    .string()
    .refine((sourceFile: string) => sourceFile.trim().length > 0)
    .optional(),
  stage: StageDtoSchema,
  sequenceNumber: z.number().int(),
  content: RepresentationContentDtoSchema,
  fragments: z.array(FragmentDtoSchema),
});

export type RepresentationDto = z.infer<typeof RepresentationDtoSchema>;
