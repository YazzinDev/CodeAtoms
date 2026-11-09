import { z } from "zod";
import { Stage } from "../../../domain/model/representation/Stage";
import { FragmentDbDtoSchema } from "./FragmentDbDto";
import { RepresentationContentDbDtoSchema } from "./RepresentationContentDbDto";

/**
 * Zod schema matching the Stage domain enum.
 */
export const StageDbDtoSchema = z.enum(Stage);
export type StageDbDto = z.infer<typeof StageDbDtoSchema>;

/**
 * Zod schema and DTO contract for a representation within the compilation pipeline.
 */
export const RepresentationDbDtoSchema = z.object({
  id: z.string(),
  sourceFile: z
    .string()
    .refine((sourceFile: string) => sourceFile.trim().length > 0)
    .optional(),
  stage: StageDbDtoSchema,
  displayName: z.string().trim().min(1).optional(),
  sequenceNumber: z.number().int(),
  content: RepresentationContentDbDtoSchema,
  fragments: z.array(FragmentDbDtoSchema),
});

export type RepresentationDbDto = z.infer<typeof RepresentationDbDtoSchema>;
