import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { CompilationTraceDbDto } from "../dto/CompilationTraceDbDto";
import { RepresentationDbMapper } from "./RepresentationDbMapper";
import { RelationDbMapper } from "./RelationDbMapper";
import { OptimizationStepDbMapper } from "./OptimizationStepDbMapper";

/** Maps a complete trace by converting its representations, relations and optimization history. */
export const CompilationTraceDbMapper = {
  toDomain(storedTrace: CompilationTraceDbDto): CompilationTrace {
    return {
      representations: storedTrace.representations.map((representation) =>
        RepresentationDbMapper.toDomain(representation),
      ),
      relations: storedTrace.relations.map((relation) => RelationDbMapper.toDomain(relation)),
      optimizationSteps: storedTrace.optimizationSteps.map((optimizationStep) =>
        OptimizationStepDbMapper.toDomain(optimizationStep),
      ),
    };
  },
  toDbDto(trace: CompilationTrace): CompilationTraceDbDto {
    return {
      representations: trace.representations.map((representation) =>
        RepresentationDbMapper.toDbDto(representation),
      ),
      relations: trace.relations.map((relation) => RelationDbMapper.toDbDto(relation)),
      optimizationSteps: trace.optimizationSteps.map((optimizationStep) =>
        OptimizationStepDbMapper.toDbDto(optimizationStep),
      ),
    };
  },
};
