import { z } from "zod";

/**
 * Stored traces retain fragment categories supplied by their producer.
 */
export const FragmentTypeDbDtoSchema = z
  .string()
  .refine((fragmentType: string) => fragmentType.trim().length > 0);
export type FragmentTypeDbDto = z.infer<typeof FragmentTypeDbDtoSchema>;

/**
 * Zod schema and DTO contract for fragment metadata.
 */
export const FragmentDbDtoSchema = z.object({
  id: z.string(),
  type: FragmentTypeDbDtoSchema,
});

export type FragmentDbDto = z.infer<typeof FragmentDbDtoSchema>;
