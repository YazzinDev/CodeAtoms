import { z } from "zod";
import { RelationType } from "../../../domain/model/relation/RelationType";

/**
 * Zod schema matching the RelationType domain enum.
 */
export const RelationTypeDbDtoSchema = z.enum(RelationType);
export type RelationTypeDbDto = z.infer<typeof RelationTypeDbDtoSchema>;

/**
 * Zod schema and DTO contract for a compiler relation.
 * Sources and targets are serialized as arrays in database records and mapped to Sets in the domain.
 */
export const RelationDbDtoSchema = z.object({
  id: z.string(),
  type: RelationTypeDbDtoSchema,
  sources: z.array(z.string()),
  targets: z.array(z.string()),
});

export type RelationDbDto = z.infer<typeof RelationDbDtoSchema>;
