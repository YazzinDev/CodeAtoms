import { z } from "zod";
import { FragmentType } from "../../../domain/model/fragment/FragmentType";

/**
 * Zod schema matching the FragmentType domain enum.
 */
export const FragmentTypeApiDtoSchema = z.enum(FragmentType);
export type FragmentTypeApiDto = z.infer<typeof FragmentTypeApiDtoSchema>;

/**
 * Zod schema and DTO contract for fragment metadata.
 */
export const FragmentApiDtoSchema = z.object({
  id: z.string(),
  type: FragmentTypeApiDtoSchema,
});

export type FragmentApiDto = z.infer<typeof FragmentApiDtoSchema>;
