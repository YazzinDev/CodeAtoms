import type { Representation } from "../../domain/model/representation/Representation";
import type { RepresentationDto } from "../dto/RepresentationDto";
import { FragmentMapper } from "./FragmentMapper";
import { RepresentationContentMapper } from "./RepresentationContentMapper";

/**
 * Bidirectional mapper translating between Representation domain model and RepresentationDto wire format.
 */
export const RepresentationMapper = {
  toDomain(dto: RepresentationDto): Representation {
    return {
      id: dto.id,
      ...(dto.sourceFile !== undefined ? { sourceFile: dto.sourceFile } : {}),
      stage: dto.stage,
      sequenceNumber: dto.sequenceNumber,
      content: RepresentationContentMapper.toDomain(dto.content),
      fragments: dto.fragments.map((fragment) => FragmentMapper.toDomain(fragment)),
    };
  },

  toDto(domain: Representation): RepresentationDto {
    return {
      id: domain.id,
      ...(domain.sourceFile !== undefined ? { sourceFile: domain.sourceFile } : {}),
      stage: domain.stage,
      sequenceNumber: domain.sequenceNumber,
      content: RepresentationContentMapper.toDto(domain.content),
      fragments: domain.fragments.map((fragment) => FragmentMapper.toDto(fragment)),
    };
  },
};
