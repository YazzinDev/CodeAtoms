import { z } from "zod";
import { RelationType } from "../../../domain/model/relation/RelationType";

/**
 * Zod schema matching the RelationType domain enum.
 */
export const RelationTypeApiDtoSchema = z.enum(RelationType);
export type RelationTypeApiDto = z.infer<typeof RelationTypeApiDtoSchema>;

/**
 * Zod schema and DTO contract for a compiler relation.
 * Sources and targets are serialized as arrays in JSON/DTO and mapped to Sets in the domain.
 */
export const RelationApiDtoSchema = z.object({
  id: z.string(),
  type: RelationTypeApiDtoSchema,
  sources: z.array(z.string()),
  targets: z.array(z.string()),
});

export type RelationApiDto = z.infer<typeof RelationApiDtoSchema>;
