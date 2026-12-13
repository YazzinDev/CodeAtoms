package dev.yazzin.backend.shared.domain.service.trace;

import static dev.yazzin.backend.shared.domain.service.trace.TraceValidationTestFactory.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.BinaryFragmentType;
import dev.yazzin.backend.shared.domain.exception.trace.TraceValidationException;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.FragmentLineNumberMapping;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextRange;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Whole-trace validation rejects graphs that local constructors cannot check")
class CompilationTraceValidationTest {
    private final CompilationTraceValidationService validator = new CompilationTraceValidationService();

    @Test
    @DisplayName("Accepts local containment and a cross-representation mapping")
    void acceptsValidGraph() {
        // Arrange
        Relation containment = relation("CONTAIN", RelationType.CONTAINS, PARENT, CHILD);
        Relation mapping = relation("MAP", RelationType.MAPS_TO, CHILD, VM);
        CompilationTrace trace = textTrace(List.of(containment, mapping));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertThat(failure).isNull();
    }

    @Test
    @DisplayName("Rejects unknown relation endpoints")
    void rejectsUnknownEndpoint() {
        // Arrange
        Relation mapping = relation("MAP", RelationType.MAPS_TO, CHILD, new FragmentId("MISSING"));
        CompilationTrace trace = textTrace(List.of(mapping));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Unknown target");
    }

    @Test
    @DisplayName("Rejects duplicate relation IDs even when their endpoints differ")
    void rejectsDuplicateRelationIds() {
        // Arrange
        Relation first = relation("DUPLICATE", RelationType.MAPS_TO, CHILD, VM);
        Relation second = relation("DUPLICATE", RelationType.MAPS_TO, THIRD, VM);
        CompilationTrace trace = textTrace(List.of(first, second));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Duplicate ID");
    }

    @Test
    @DisplayName("Rejects duplicate representations before indexing their fragments")
    void rejectsDuplicateRepresentationIds() {
        // Arrange
        CompilationTrace valid = textTrace(List.of());
        Representation repeated = valid.representations().getFirst();
        CompilationTrace trace = new CompilationTrace(List.of(repeated, repeated), List.of(), List.of());

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Duplicate ID");
    }

    @Test
    @DisplayName("A fragment ID cannot belong to two different text representations")
    void rejectsDuplicateFragmentIdsAcrossRepresentations() {
        // Arrange
        Representation jack = textTrace(List.of()).representations().getFirst();
        Representation lines = lineNumberTrace(new FragmentLineNumberMapping(CHILD, 1))
                .representations()
                .getFirst();
        CompilationTrace trace = new CompilationTrace(List.of(jack, lines), List.of(), List.of());

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Duplicate ID: " + CHILD.value());
    }

    @Test
    @DisplayName("Rejects containment across representation boundaries")
    void rejectsCrossRepresentationContainment() {
        // Arrange
        CompilationTrace trace = textTrace(List.of(relation("CONTAIN", RelationType.CONTAINS, PARENT, VM)));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "CONTAINS crosses");
    }

    @Test
    @DisplayName("Rejects transformations within the same representation")
    void rejectsLocalTransformation() {
        // Arrange
        CompilationTrace trace = textTrace(List.of(relation("MAP", RelationType.MAPS_TO, PARENT, CHILD)));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Transformation stays");
    }

    @Test
    @DisplayName("Rejects a child with two direct parents")
    void rejectsMultipleParents() {
        // Arrange
        Relation first = relation("P1", RelationType.CONTAINS, PARENT, CHILD);
        Relation second = relation("P2", RelationType.CONTAINS, THIRD, CHILD);
        CompilationTrace trace = textTrace(List.of(first, second));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Repeated containment parent");
    }

    @Test
    @DisplayName("Rejects indirect containment cycles")
    void rejectsCycle() {
        // Arrange
        Relation first = relation("FORWARD", RelationType.CONTAINS, PARENT, CHILD);
        Relation second = relation("BACKWARD", RelationType.CONTAINS, CHILD, PARENT);
        CompilationTrace trace = textTrace(List.of(first, second));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Containment cycle");
    }

    @Test
    @DisplayName("Rejects inclusive offsets beyond the representation text")
    void rejectsOutOfBoundsRange() {
        // Arrange
        Representation representation = textRepresentation(new TextRange(0, 3), new TextRange(1, 1), true);
        CompilationTrace trace = new CompilationTrace(List.of(representation), List.of(), List.of());

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Text range exceeds");
    }

    @Test
    @DisplayName("Accepts fragments mapped only to a one-based line number")
    void acceptsLineNumberMapping() {
        // Arrange
        CompilationTrace trace = lineNumberTrace(new FragmentLineNumberMapping(CHILD, 2));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertThat(failure).isNull();
    }

    @Test
    @DisplayName("Rejects line numbers outside the text")
    void rejectsOutOfBoundsLineNumber() {
        // Arrange
        CompilationTrace trace = lineNumberTrace(new FragmentLineNumberMapping(CHILD, 3));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Line mapping exceeds content");
    }

    @Test
    @DisplayName("Rejects line mappings to fragments from another representation")
    void rejectsForeignLineFragment() {
        // Arrange
        CompilationTrace trace = lineNumberTrace(new FragmentLineNumberMapping(VM, 1));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Line mapping uses a foreign fragment");
    }

    @Test
    @DisplayName("Rejects a fragment that has no text mapping")
    void rejectsMissingMapping() {
        // Arrange
        Representation representation = textRepresentation(new TextRange(0, 2), new TextRange(1, 1), false);
        CompilationTrace trace = new CompilationTrace(List.of(representation), List.of(), List.of());

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Text fragments are missing");
    }

    @Test
    @DisplayName("Rejects a child range outside its declared parent")
    void rejectsInconsistentTextContainment() {
        // Arrange
        Representation representation = textRepresentation(new TextRange(0, 0), new TextRange(1, 1), true);
        Relation contains = relation("CONTAIN", RelationType.CONTAINS, PARENT, CHILD);
        CompilationTrace trace = new CompilationTrace(List.of(representation), List.of(contains), List.of());

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Child text range lies outside");
    }

    @Test
    @DisplayName("Rejects missing tree containment edges even when every fragment exists")
    void rejectsTreeRelationMismatch() {
        // Arrange
        CompilationTrace trace = treeTrace(List.of());

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertInvalid(failure, "Tree and CONTAINS disagree");
    }

    @Test
    @DisplayName("Accepts a tree whose direct child edges match CONTAINS exactly")
    void acceptsConsistentTree() {
        // Arrange
        CompilationTrace trace = treeTrace(List.of(relation("CONTAIN", RelationType.CONTAINS, PARENT, CHILD)));

        // Act
        Throwable failure = catchThrowable(() -> validator.validate(trace));

        // Assert
        assertThat(failure).isNull();
    }

    /** Requires a named invariant failure rather than an incidental indexing exception. */
    private void assertInvalid(Throwable failure, String invariant) {
        assertThat(failure).isInstanceOf(TraceValidationException.class).hasMessageContaining(invariant);
    }

    /** Builds a text representation with one fragment for line mapping validation. */
    private CompilationTrace lineNumberTrace(FragmentLineNumberMapping lineMapping) {
        TextContent content = new TextContent("first\nsecond", List.of(), List.of(lineMapping), Optional.empty());
        Representation representation = new Representation(
                new RepresentationId("TEXT"),
                "Text",
                content,
                List.of(new Fragment(CHILD, BinaryFragmentType.BINARY_LINE_ADDRESS)),
                List.of());
        return new CompilationTrace(List.of(representation), List.of(), List.of());
    }
}
