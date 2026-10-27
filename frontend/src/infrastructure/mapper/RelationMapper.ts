import type { Relation } from "../../domain/model/relation/Relation";
import type { RelationDto } from "../dto/RelationDto";

/**
 * Bidirectional mapper translating between Relation domain model and RelationDto wire format.
 * Converts between ES6 Set in domain and plain arrays in DTO.
 */
export const RelationMapper = {
  toDomain(dto: RelationDto): Relation {
    return {
      id: dto.id,
      type: dto.type,
      sources: new Set(dto.sources),
      targets: new Set(dto.targets),
    };
  },

  toDto(domain: Relation): RelationDto {
    return {
      id: domain.id,
      type: domain.type,
      sources: Array.from(domain.sources),
      targets: Array.from(domain.targets),
    };
  },
};
