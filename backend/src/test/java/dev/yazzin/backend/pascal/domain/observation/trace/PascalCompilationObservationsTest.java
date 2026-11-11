package dev.yazzin.backend.pascal.domain.observation.trace;

import static dev.yazzin.backend.pascal.support.PascalTraceTestFactory.collectedCompilation;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Pascal compilation observation snapshots")
class PascalCompilationObservationsTest {
    @Test
    @DisplayName("Snapshot contents stay stable when the caller changes the input lists")
    void isolatesSnapshotFromMutableInputs() {
        // Arrange
        PascalCompilationObservations expectedObservations = compiledObservations();
        List<PascalTextFragment> sourceFragments = new ArrayList<>(expectedObservations.sourceFragments());
        List<PascalTreeFragment> treeFragments = new ArrayList<>(expectedObservations.treeFragments());
        List<PascalTextFragment> jasminFragments = new ArrayList<>(expectedObservations.jasminFragments());
        List<Relation> relations = new ArrayList<>(expectedObservations.relations());
        PascalCompilationObservations snapshot =
                new PascalCompilationObservations(sourceFragments, treeFragments, jasminFragments, relations);

        // Act
        sourceFragments.clear();
        treeFragments.clear();
        jasminFragments.clear();
        relations.clear();

        // Assert
        assertThat(snapshot).isEqualTo(expectedObservations);
    }

    @Test
    @DisplayName("Snapshot fragments and relations are read-only")
    void exposesReadOnlyLists() {
        // Arrange
        PascalCompilationObservations observations = compiledObservations();

        // Act
        List<PascalTextFragment> sourceFragments = observations.sourceFragments();
        List<PascalTreeFragment> treeFragments = observations.treeFragments();
        List<PascalTextFragment> jasminFragments = observations.jasminFragments();
        List<Relation> relations = observations.relations();

        // Assert
        assertThatThrownBy(sourceFragments::clear).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(treeFragments::clear).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(jasminFragments::clear).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(relations::clear).isInstanceOf(UnsupportedOperationException.class);
    }

    /** Supplies nonempty source, tree, Jasmin and relation lists from one successful compiler run. */
    private PascalCompilationObservations compiledObservations() {
        SourceDocument sourceDocument = new SourceDocument("hello.pas", "program hello; begin writeln(1) end.");
        return collectedCompilation(sourceDocument).observations();
    }
}
