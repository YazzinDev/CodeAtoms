import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { CompilationTraceApiDto } from "../dto/CompilationTraceApiDto";
import { RelationApiMapper } from "./RelationApiMapper";
import { RepresentationApiMapper } from "./RepresentationApiMapper";

/**
 * Bidirectional root mapper translating between CompilationTrace domain model and CompilationTraceApiDto wire format.
 */
export const CompilationTraceApiMapper = {
  toDomain(dto: CompilationTraceApiDto): CompilationTrace {
    return {
      representations: dto.representations.map((representation) =>
        RepresentationApiMapper.toDomain(representation),
      ),
      relations: dto.relations.map((relation) => RelationApiMapper.toDomain(relation)),
      optimizationSteps: dto.optimizationSteps.map((optimizationStep) => ({
        ...optimizationStep,
        beforeRepresentationIds: [...optimizationStep.beforeRepresentationIds],
        afterRepresentationIds: [...optimizationStep.afterRepresentationIds],
      })),
    };
  },

  toDto(domain: CompilationTrace): CompilationTraceApiDto {
    return {
      representations: domain.representations.map((representation) =>
        RepresentationApiMapper.toDto(representation),
      ),
      relations: domain.relations.map((relation) => RelationApiMapper.toDto(relation)),
      optimizationSteps: domain.optimizationSteps.map((optimizationStep) => ({
        ...optimizationStep,
        beforeRepresentationIds: [...optimizationStep.beforeRepresentationIds],
        afterRepresentationIds: [...optimizationStep.afterRepresentationIds],
      })),
    };
  },
};
