import type { Relation } from "../../../domain/model/relation/Relation";
import type { RelationApiDto } from "../dto/RelationApiDto";

/**
 * Bidirectional mapper translating between Relation domain model and RelationApiDto wire format.
 * Converts between ES6 Set in domain and plain arrays in DTO.
 */
export const RelationApiMapper = {
  toDomain(dto: RelationApiDto): Relation {
    return {
      id: dto.id,
      type: dto.type,
      sources: new Set(dto.sources),
      targets: new Set(dto.targets),
    };
  },

  toApiDto(domain: Relation): RelationApiDto {
    return {
      id: domain.id,
      type: domain.type,
      sources: Array.from(domain.sources),
      targets: Array.from(domain.targets),
    };
  },
};
