import { z } from "zod";
import { RelationType } from "../../domain/model/relation/RelationType";

/**
 * Zod schema matching the RelationType domain enum.
 */
export const RelationTypeDtoSchema = z.enum(RelationType);
export type RelationTypeDto = z.infer<typeof RelationTypeDtoSchema>;

/**
 * Zod schema and DTO contract for a compiler relation.
 * Sources and targets are serialized as arrays in JSON/DTO and mapped to Sets in the domain.
 */
export const RelationDtoSchema = z.object({
  id: z.string(),
  type: RelationTypeDtoSchema,
  sources: z.array(z.string()),
  targets: z.array(z.string()),
});

export type RelationDto = z.infer<typeof RelationDtoSchema>;
