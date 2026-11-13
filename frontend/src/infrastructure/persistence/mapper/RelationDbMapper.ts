import type { Relation } from "../../../domain/model/relation/Relation";
import type { RelationDbDto } from "../dto/RelationDbDto";

/** Maps fragment relations and converts domain sets to database arrays. */
export const RelationDbMapper = {
  toDomain(storedRelation: RelationDbDto): Relation {
    return {
      id: storedRelation.id,
      type: storedRelation.type,
      sources: new Set(storedRelation.sources),
      targets: new Set(storedRelation.targets),
    };
  },

  toDbDto(relation: Relation): RelationDbDto {
    return {
      id: relation.id,
      type: relation.type,
      sources: Array.from(relation.sources),
      targets: Array.from(relation.targets),
    };
  },
};
