package dev.yazzin.backend.domain.model.shared.trace;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.shared.trace.relation.Relation;
import dev.yazzin.backend.domain.model.shared.trace.representation.Representation;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory.MutableTraceLists;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("CompilationTrace representation and relation ownership")
class CompilationTraceTest {
    @Test
    @DisplayName("Clearing the source representation list does not change the trace")
    void copiesRepresentationListDuringConstruction() {
        // Arrange
        MutableTraceLists fixture = TraceCollectionTestFactory.traceWithMutableLists();
        List<Representation> expectedRepresentations = List.copyOf(fixture.representations());

        // Act
        fixture.representations().clear();

        // Assert
        assertThat(fixture.trace().representations()).containsExactlyElementsOf(expectedRepresentations);
    }

    @Test
    @DisplayName("Clearing the source relation list does not change the trace")
    void copiesRelationListDuringConstruction() {
        // Arrange
        MutableTraceLists fixture = TraceCollectionTestFactory.traceWithMutableLists();
        List<Relation> expectedRelations = List.copyOf(fixture.relations());

        // Act
        fixture.relations().clear();

        // Assert
        assertThat(fixture.trace().relations()).containsExactlyElementsOf(expectedRelations);
    }
}
