import { z } from "zod";
import { FragmentApiDtoSchema } from "./FragmentApiDto";
import { RepresentationContentApiDtoSchema } from "./RepresentationContentApiDto";

/**
 * Zod schema and DTO contract for a representation within the compilation pipeline.
 */
export const RepresentationApiDtoSchema = z.object({
  id: z.string(),
  sources: z.array(z.string().refine((sourceName: string) => sourceName.trim().length > 0)),
  stage: z.string().refine((stage: string) => stage.trim().length > 0),
  displayName: z.string().trim().min(1).optional(),
  sequenceNumber: z.number().int(),
  content: RepresentationContentApiDtoSchema,
  fragments: z.array(FragmentApiDtoSchema),
});

export type RepresentationApiDto = z.infer<typeof RepresentationApiDtoSchema>;
