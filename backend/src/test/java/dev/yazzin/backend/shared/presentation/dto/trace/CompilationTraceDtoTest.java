package dev.yazzin.backend.shared.presentation.dto.trace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.shared.presentation.dto.trace.representation.RepresentationDto;
import dev.yazzin.backend.shared.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

@DisplayName("CompilationTraceDto collection ownership")
class CompilationTraceDtoTest {
    private final CompilationTraceDtoMapper traceMapper = Mappers.getMapper(CompilationTraceDtoMapper.class);

    @Test
    @DisplayName("The representation list returned by a trace DTO cannot be modified")
    void rejectsMutationOfDtoRepresentations() {
        // Arrange
        CompilationTraceDto traceDto = traceMapper.toApiDto(
                TraceCollectionTestFactory.traceWithMutableLists().trace());

        // Act
        Throwable mutationFailure =
                catchThrowable(() -> traceDto.representations().clear());

        // Assert
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Changing the constructor input cannot change a trace DTO's representations")
    void copiesRepresentationConstructorInput() {
        // Arrange
        CompilationTraceDto mapped = traceMapper.toApiDto(
                TraceCollectionTestFactory.traceWithMutableLists().trace());
        List<RepresentationDto> mutableRepresentations = new ArrayList<>(mapped.representations());
        CompilationTraceDto traceDto = new CompilationTraceDto(mutableRepresentations, mapped.relations(), List.of());

        // Act
        mutableRepresentations.clear();

        // Assert
        assertThat(traceDto.representations()).containsExactlyElementsOf(mapped.representations());
    }

    @Test
    @DisplayName("Optimization history is copied and cannot be modified")
    void copiesOptimizationStepConstructorInput() {
        // Arrange
        OptimizationStepDto step = new OptimizationStepDto(
                "CONSTANT_FOLDING",
                "Evaluate constants.",
                "Main.jack",
                List.of("JACK_0", "AST_0"),
                List.of("OPTIMIZED_JACK_0", "OPTIMIZED_AST_0"),
                "R_0");
        List<OptimizationStepDto> mutableSteps = new ArrayList<>(List.of(step));
        CompilationTraceDto traceDto = new CompilationTraceDto(List.of(), List.of(), mutableSteps);

        // Act
        mutableSteps.clear();
        Throwable mutationFailure =
                catchThrowable(() -> traceDto.optimizationSteps().clear());

        // Assert
        assertThat(traceDto.optimizationSteps()).containsExactly(step);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
