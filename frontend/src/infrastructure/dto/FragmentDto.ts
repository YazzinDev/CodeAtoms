import { z } from "zod";
import { FragmentType } from "../../domain/model/fragment/FragmentType";

/**
 * Zod schema matching the FragmentType domain enum.
 */
export const FragmentTypeDtoSchema = z.enum(FragmentType);
export type FragmentTypeDto = z.infer<typeof FragmentTypeDtoSchema>;

/**
 * Zod schema and DTO contract for fragment metadata.
 */
export const FragmentDtoSchema = z.object({
  id: z.string(),
  type: FragmentTypeDtoSchema,
});

export type FragmentDto = z.infer<typeof FragmentDtoSchema>;
