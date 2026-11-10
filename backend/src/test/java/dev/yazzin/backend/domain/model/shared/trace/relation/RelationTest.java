package dev.yazzin.backend.domain.model.shared.trace.relation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.shared.trace.fragment.FragmentId;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory.MutableRelationSources;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Relation source identifier ownership")
class RelationTest {
    @Test
    @DisplayName("Clearing the source fragment IDs does not change the relation")
    void copiesRelationSourcesDuringConstruction() {
        // Arrange
        MutableRelationSources fixture = TraceCollectionTestFactory.relationWithMutableSources();
        Set<FragmentId> expectedSources = Set.copyOf(fixture.sources());

        // Act
        fixture.sources().clear();

        // Assert
        assertThat(fixture.relation().sources()).containsExactlyInAnyOrderElementsOf(expectedSources);
    }

    @Test
    @DisplayName("Relation source IDs cannot be modified through the getter")
    void rejectsMutationOfRelationSources() {
        // Arrange
        Relation relation =
                TraceCollectionTestFactory.relationWithMutableSources().relation();

        // Act
        Throwable mutationFailure = catchThrowable(() -> relation.sources().clear());

        // Assert
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
