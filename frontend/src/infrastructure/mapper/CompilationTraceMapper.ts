import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { CompilationTraceDto } from "../dto/CompilationTraceDto";
import { RelationMapper } from "./RelationMapper";
import { RepresentationMapper } from "./RepresentationMapper";

/**
 * Bidirectional root mapper translating between CompilationTrace domain model and CompilationTraceDto wire format.
 */
export const CompilationTraceMapper = {
  toDomain(dto: CompilationTraceDto): CompilationTrace {
    return {
      representations: dto.representations.map((representation) =>
        RepresentationMapper.toDomain(representation),
      ),
      relations: dto.relations.map((relation) => RelationMapper.toDomain(relation)),
      optimizationSteps: dto.optimizationSteps.map((optimizationStep) => ({ ...optimizationStep })),
    };
  },

  toDto(domain: CompilationTrace): CompilationTraceDto {
    return {
      representations: domain.representations.map((representation) =>
        RepresentationMapper.toDto(representation),
      ),
      relations: domain.relations.map((relation) => RelationMapper.toDto(relation)),
      optimizationSteps: domain.optimizationSteps.map((optimizationStep) => ({
        ...optimizationStep,
      })),
    };
  },
};
