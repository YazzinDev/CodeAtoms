import { z } from "zod";

/**
 * Fragment categories are supplied by the trace producer.
 */
export const FragmentTypeApiDtoSchema = z
  .string()
  .refine((fragmentType: string) => fragmentType.trim().length > 0);
export type FragmentTypeApiDto = z.infer<typeof FragmentTypeApiDtoSchema>;

/**
 * Zod schema and DTO contract for fragment metadata.
 */
export const FragmentApiDtoSchema = z.object({
  id: z.string(),
  type: FragmentTypeApiDtoSchema,
});

export type FragmentApiDto = z.infer<typeof FragmentApiDtoSchema>;
