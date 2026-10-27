package dev.yazzin.backend.domain.model.trace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.content.TextRange;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeNode;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory.MutableRelationSources;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory.MutableTextRanges;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory.MutableTraceLists;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory.MutableTreeChildren;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Trace collection immutability")
class TraceImmutabilityTest {
    @Test
    @DisplayName("Clearing the source representation list does not change the trace")
    void copiesRepresentationListDuringConstruction() {
        //Arrange
        MutableTraceLists fixture = TraceCollectionTestFactory.traceWithMutableLists();
        List<Representation> expectedRepresentations = List.copyOf(fixture.representations());

        //Act
        fixture.representations().clear();

        //Assert
        assertThat(fixture.trace().representations()).containsExactlyElementsOf(expectedRepresentations);
    }

    @Test
    @DisplayName("Clearing the source relation list does not change the trace")
    void copiesRelationListDuringConstruction() {
        //Arrange
        MutableTraceLists fixture = TraceCollectionTestFactory.traceWithMutableLists();
        List<Relation> expectedRelations = List.copyOf(fixture.relations());

        //Act
        fixture.relations().clear();

        //Assert
        assertThat(fixture.trace().relations()).containsExactlyElementsOf(expectedRelations);
    }

    @Test
    @DisplayName("Clearing the source children does not change the tree node")
    void copiesTreeChildrenDuringConstruction() {
        //Arrange
        MutableTreeChildren fixture = TraceCollectionTestFactory.treeWithMutableChildren();
        List<TreeNode> expectedChildren = List.copyOf(fixture.children());

        //Act
        fixture.children().clear();

        //Assert
        assertThat(fixture.treeNode().children()).containsExactlyElementsOf(expectedChildren);
    }

    @Test
    @DisplayName("Clearing the source fragment IDs does not change the relation")
    void copiesRelationSourcesDuringConstruction() {
        //Arrange
        MutableRelationSources fixture = TraceCollectionTestFactory.relationWithMutableSources();
        Set<FragmentId> expectedSources = Set.copyOf(fixture.sources());

        //Act
        fixture.sources().clear();

        //Assert
        assertThat(fixture.relation().sources()).containsExactlyInAnyOrderElementsOf(expectedSources);
    }

    @Test
    @DisplayName("Clearing the source ranges does not change the fragment text mapping")
    void copiesTextRangesDuringConstruction() {
        //Arrange
        MutableTextRanges fixture = TraceCollectionTestFactory.textMappingWithMutableRanges();
        List<TextRange> expectedRanges = List.copyOf(fixture.ranges());

        //Act
        fixture.ranges().clear();

        //Assert
        assertThat(fixture.textMapping().ranges()).containsExactlyElementsOf(expectedRanges);
    }

    @Test
    @DisplayName("Relation source IDs cannot be modified through the getter")
    void rejectsMutationOfRelationSources() {
        //Arrange
        Relation relation =
                TraceCollectionTestFactory.relationWithMutableSources().relation();

        //Act
        Throwable mutationFailure = catchThrowable(() -> relation.sources().clear());

        //Assert
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
