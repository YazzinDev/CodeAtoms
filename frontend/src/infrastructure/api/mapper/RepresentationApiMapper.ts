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
      ...(dto.sourceFile !== undefined ? { sourceFile: dto.sourceFile } : {}),
      stage: dto.stage,
      sequenceNumber: dto.sequenceNumber,
      content: RepresentationContentApiMapper.toDomain(dto.content),
      fragments: dto.fragments.map((fragment) => FragmentApiMapper.toDomain(fragment)),
    };
  },

  toDto(domain: Representation): RepresentationApiDto {
    return {
      id: domain.id,
      ...(domain.sourceFile !== undefined ? { sourceFile: domain.sourceFile } : {}),
      stage: domain.stage,
      sequenceNumber: domain.sequenceNumber,
      content: RepresentationContentApiMapper.toDto(domain.content),
      fragments: domain.fragments.map((fragment) => FragmentApiMapper.toDto(fragment)),
    };
  },
};
