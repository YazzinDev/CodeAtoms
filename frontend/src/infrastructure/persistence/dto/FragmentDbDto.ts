import { z } from "zod";
import { FragmentType } from "../../../domain/model/fragment/FragmentType";

/**
 * Zod schema matching the FragmentType domain enum.
 */
export const FragmentTypeDbDtoSchema = z.enum(FragmentType);
export type FragmentTypeDbDto = z.infer<typeof FragmentTypeDbDtoSchema>;

/**
 * Zod schema and DTO contract for fragment metadata.
 */
export const FragmentDbDtoSchema = z.object({
  id: z.string(),
  type: FragmentTypeDbDtoSchema,
});

export type FragmentDbDto = z.infer<typeof FragmentDbDtoSchema>;
