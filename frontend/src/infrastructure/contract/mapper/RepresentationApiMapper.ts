import type { Representation } from "../../../domain/model/representation/Representation";
import type { RepresentationApiDto } from "../dto/RepresentationApiDto";
import { FragmentApiMapper } from "./FragmentApiMapper";
import { RepresentationContentApiMapper } from "./RepresentationContentApiMapper";

/**
 * Bidirectional mapper translating between Representation domain model and RepresentationApiDto wire format.
 */
export const RepresentationApiMapper = {
  toDomain(dto: RepresentationApiDto): Representation {
    return {
      id: dto.id,
      sources: [...dto.sources],
      displayName: dto.displayName,
      content: RepresentationContentApiMapper.toDomain(dto.content),
      fragments: dto.fragments.map((fragment) => FragmentApiMapper.toDomain(fragment)),
    };
  },

  toApiDto(domain: Representation): RepresentationApiDto {
    return {
      id: domain.id,
      sources: [...domain.sources],
      displayName: domain.displayName,
      content: RepresentationContentApiMapper.toApiDto(domain.content),
      fragments: domain.fragments.map((fragment) => FragmentApiMapper.toApiDto(fragment)),
    };
  },
};
