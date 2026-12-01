package dev.yazzin.backend.shared.domain.model.trace.relation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory.MutableRelationSources;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

@DisplayName("Relation endpoint sets")
class RelationTest {
    @Test
    @DisplayName("An optimization relation needs at least one endpoint")
    void rejectsOptimizationWithoutEndpoints() {
        // Arrange
        RelationId relationId = new RelationId("empty");

        // Act and assert
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new Relation(relationId, RelationType.OPTIMIZED_TO, Set.of(), Set.of()))
                .withMessageContaining("at least one endpoint");
    }

    @ParameterizedTest
    @EnumSource(
            value = RelationType.class,
            names = {"MAPS_TO", "CONTAINS"})
    @DisplayName("Mapping and containment require sources and targets")
    void rejectsOtherRelationsWithOneEmptySide(RelationType relationType) {
        // Arrange
        RelationId relationId = new RelationId("one-sided");
        Set<FragmentId> fragments = Set.of(new FragmentId("fragment"));

        // Act and assert
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new Relation(relationId, relationType, Set.of(), fragments))
                .withMessageContaining("both sources and targets");
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new Relation(relationId, relationType, fragments, Set.of()))
                .withMessageContaining("both sources and targets");
    }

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
