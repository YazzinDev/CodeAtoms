import { z } from "zod";
import { FragmentDbDtoSchema } from "./FragmentDbDto";
import { RepresentationContentDbDtoSchema } from "./RepresentationContentDbDto";

/**
 * Zod schema and DTO contract for a representation within the compilation pipeline.
 */
export const RepresentationDbDtoSchema = z.object({
  id: z.string(),
  sources: z.array(z.string().refine((sourceName: string) => sourceName.trim().length > 0)),
  displayName: z.string().trim().min(1),
  content: RepresentationContentDbDtoSchema,
  fragments: z.array(FragmentDbDtoSchema),
});

export type RepresentationDbDto = z.infer<typeof RepresentationDbDtoSchema>;
