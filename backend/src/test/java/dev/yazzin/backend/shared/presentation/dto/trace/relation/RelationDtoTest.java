package dev.yazzin.backend.shared.presentation.dto.trace.relation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.shared.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

@DisplayName("RelationDto source identifier ownership")
class RelationDtoTest {
    private final CompilationTraceDtoMapper traceMapper = Mappers.getMapper(CompilationTraceDtoMapper.class);

    @Test
    @DisplayName("The source IDs returned by a relation DTO cannot be modified")
    void rejectsMutationOfDtoRelationSources() {
        // Arrange
        RelationDto relationDto = traceMapper.toApiDto(
                TraceCollectionTestFactory.relationWithMutableSources().relation());

        // Act
        Throwable mutationFailure = catchThrowable(() -> relationDto.sources().clear());

        // Assert
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Changing the constructor input cannot change a relation DTO's source IDs")
    void copiesSourceIdConstructorInput() {
        // Arrange
        RelationDto mapped = traceMapper.toApiDto(
                TraceCollectionTestFactory.relationWithMutableSources().relation());
        List<String> mutableSources = new ArrayList<>(mapped.sources());
        RelationDto relationDto = new RelationDto(mapped.id(), mapped.type(), mutableSources, mapped.targets());

        // Act
        mutableSources.clear();

        // Assert
        assertThat(relationDto.sources()).containsExactlyElementsOf(mapped.sources());
    }
}
