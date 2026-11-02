package dev.yazzin.backend.presentation.dto.trace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.presentation.dto.trace.relation.RelationDto;
import dev.yazzin.backend.presentation.dto.trace.representation.RepresentationDto;
import dev.yazzin.backend.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

@DisplayName("Trace DTO collection immutability")
class TraceDtoImmutabilityTest {
    private final CompilationTraceDtoMapper traceMapper = Mappers.getMapper(CompilationTraceDtoMapper.class);

    @Test
    @DisplayName("The representation list returned by a trace DTO cannot be modified")
    void rejectsMutationOfDtoRepresentations() {
        //Arrange
        CompilationTraceDto traceDto = traceMapper.toDto(
                TraceCollectionTestFactory.traceWithMutableLists().trace());

        //Act
        Throwable mutationFailure =
                catchThrowable(() -> traceDto.representations().clear());

        //Assert
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("The source IDs returned by a relation DTO cannot be modified")
    void rejectsMutationOfDtoRelationSources() {
        //Arrange
        RelationDto relationDto = traceMapper.toDto(
                TraceCollectionTestFactory.relationWithMutableSources().relation());

        //Act
        Throwable mutationFailure = catchThrowable(() -> relationDto.sources().clear());

        //Assert
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Changing the constructor input cannot change a trace DTO's representations")
    void copiesRepresentationConstructorInput() {
        //Arrange
        CompilationTraceDto mapped = traceMapper.toDto(
                TraceCollectionTestFactory.traceWithMutableLists().trace());
        List<RepresentationDto> mutableRepresentations = new ArrayList<>(mapped.representations());
        CompilationTraceDto traceDto = new CompilationTraceDto(mutableRepresentations, mapped.relations(), List.of());

        //Act
        mutableRepresentations.clear();

        //Assert
        assertThat(traceDto.representations()).containsExactlyElementsOf(mapped.representations());
    }

    @Test
    @DisplayName("Optimization history is copied and cannot be modified")
    void copiesOptimizationStepConstructorInput() {
        //Arrange
        OptimizationStepDto step = new OptimizationStepDto(
                "CONSTANT_FOLDING",
                "Evaluate constants.",
                "Main.jack",
                "AST_0",
                "JACK_0",
                "OPTIMIZED_AST_0",
                "OPTIMIZED_JACK_0",
                "R_0");
        List<OptimizationStepDto> mutableSteps = new ArrayList<>(List.of(step));
        CompilationTraceDto traceDto = new CompilationTraceDto(List.of(), List.of(), mutableSteps);

        //Act
        mutableSteps.clear();
        Throwable mutationFailure =
                catchThrowable(() -> traceDto.optimizationSteps().clear());

        //Assert
        assertThat(traceDto.optimizationSteps()).containsExactly(step);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Changing the constructor input cannot change a relation DTO's source IDs")
    void copiesSourceIdConstructorInput() {
        //Arrange
        RelationDto mapped = traceMapper.toDto(
                TraceCollectionTestFactory.relationWithMutableSources().relation());
        List<String> mutableSources = new ArrayList<>(mapped.sources());
        RelationDto relationDto = new RelationDto(mapped.id(), mapped.type(), mutableSources, mapped.targets());

        //Act
        mutableSources.clear();

        //Assert
        assertThat(relationDto.sources()).containsExactlyElementsOf(mapped.sources());
    }
}
