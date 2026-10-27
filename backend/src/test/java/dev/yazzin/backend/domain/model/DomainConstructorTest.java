package dev.yazzin.backend.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationPhase;
import dev.yazzin.backend.domain.model.compiler.diagnostic.DiagnosticCode;
import dev.yazzin.backend.domain.model.compiler.source.SourcePosition;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.fragment.JackFragmentType;
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.content.TextRange;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeNode;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EmptySource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Domain records enforce invariants during construction")
class DomainConstructorTest {
    private static final FragmentId FRAGMENT_ID = new FragmentId("TEST_FRAGMENT");
    private static final CompilationDiagnostic DIAGNOSTIC = new CompilationDiagnostic(
            DiagnosticCode.SYNTAX_ERROR,
            CompilationPhase.PARSING,
            "Expected a token",
            "Main.jack",
            Optional.empty(),
            1,
            1);

    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t", "\r\n"})
    @DisplayName("Rejects blank typed identifiers immediately without a Validator")
    void rejectsBlankTypedIdentifiers(String value) {
        //Arrange
        String invalidValue = value;

        //Act
        Throwable fragmentFailure = catchThrowable(() -> new FragmentId(invalidValue));
        Throwable relationFailure = catchThrowable(() -> new RelationId(invalidValue));
        Throwable representationFailure = catchThrowable(() -> new RepresentationId(invalidValue));

        //Assert
        assertThat(fragmentFailure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("value");
        assertThat(relationFailure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("value");
        assertThat(representationFailure)
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("value");
    }

    @Test
    @DisplayName("Lombok NonNull rejects null identifiers before the blank-string check")
    void rejectsNullTypedIdentifiersDuringConstruction() {
        //Arrange
        String missingValue = null;

        //Act
        Throwable fragmentFailure = catchThrowable(() -> new FragmentId(missingValue));
        Throwable relationFailure = catchThrowable(() -> new RelationId(missingValue));
        Throwable representationFailure = catchThrowable(() -> new RepresentationId(missingValue));

        //Assert
        assertThat(fragmentFailure).isInstanceOf(NullPointerException.class).hasMessageContaining("value");
        assertThat(relationFailure).isInstanceOf(NullPointerException.class).hasMessageContaining("value");
        assertThat(representationFailure)
                .isInstanceOf(NullPointerException.class)
                .hasMessageContaining("value");
    }

    @Test
    @DisplayName("NonNull also protects records without a handwritten compact constructor")
    void rejectsMissingFragmentIdentifierInGeneratedConstructor() {
        //Arrange
        FragmentId missingIdentifier = null;

        //Act
        Throwable failure = catchThrowable(() -> new Fragment(missingIdentifier, JackFragmentType.INTEGER_CONSTANT));

        //Assert
        assertThat(failure).isInstanceOf(NullPointerException.class).hasMessageContaining("id");
    }

    @ParameterizedTest
    @CsvSource({"-1, 0", "0, -1", "2, 1"})
    @DisplayName("Text ranges reject negative or reversed inclusive offsets")
    void rejectsInvalidTextRangeBounds(int startOffset, int endOffset) {
        //Arrange
        int invalidStart = startOffset;
        int invalidEnd = endOffset;

        //Act
        Throwable failure = catchThrowable(() -> new TextRange(invalidStart, invalidEnd));

        //Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class);
    }

    @ParameterizedTest
    @CsvSource({"-1, 0", "0, -1", "2, 1"})
    @DisplayName("Source spans reject negative or reversed inclusive offsets")
    void rejectsInvalidSourceSpanBounds(int startOffset, int endOffset) {
        //Arrange
        int invalidStart = startOffset;
        int invalidEnd = endOffset;

        //Act
        Throwable failure = catchThrowable(() -> new SourceSpan(invalidStart, invalidEnd));

        //Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Equal start and end offsets represent one valid character")
    void acceptsSingleCharacterRanges() {
        //Arrange
        int characterOffset = 0;

        //Act
        TextRange range = new TextRange(characterOffset, characterOffset);
        SourceSpan span = new SourceSpan(characterOffset, characterOffset);

        //Assert
        assertThat(range).isEqualTo(new TextRange(0, 0));
        assertThat(span).isEqualTo(new SourceSpan(0, 0));
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, Integer.MIN_VALUE})
    @DisplayName("Rejects negative representation sequence numbers during construction")
    void rejectsNegativeRepresentationSequenceNumbers(int sequenceNumber) {
        //Arrange
        int invalidSequence = sequenceNumber;

        //Act
        Throwable failure =
                catchThrowable(() -> TraceCollectionTestFactory.representationWithSequenceNumber(invalidSequence));

        //Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("sequenceNumber");
    }

    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t"})
    @DisplayName("Rejects blank tree labels during construction")
    void rejectsBlankTreeLabels(String label) {
        //Arrange
        String invalidLabel = label;

        //Act
        Throwable failure = catchThrowable(() -> new TreeNode(FRAGMENT_ID, invalidLabel, List.of()));

        //Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("label");
    }

    @ParameterizedTest
    @CsvSource({"0, 1", "-1, 1", "1, 0", "1, -1"})
    @DisplayName("Source positions and diagnostic coordinates must have positive lines and columns")
    void rejectsInvalidSourceCoordinates(int line, int column) {
        //Arrange
        CompilationDiagnostic template = DIAGNOSTIC;

        //Act
        Throwable positionFailure = catchThrowable(() -> new SourcePosition(line, column));
        Throwable diagnosticFailure = catchThrowable(() -> new CompilationDiagnostic(
                template.code(),
                template.phase(),
                template.message(),
                template.sourceFileName(),
                template.range(),
                line,
                column));

        //Assert
        assertThat(positionFailure).isInstanceOf(IllegalArgumentException.class);
        assertThat(diagnosticFailure).isInstanceOf(IllegalArgumentException.class);
    }

    @ParameterizedTest
    @CsvSource(
            value = {"''|Main.jack", "message|''"},
            delimiter = '|')
    @DisplayName("Diagnostics reject blank messages and document names during construction")
    void rejectsBlankDiagnosticText(String message, String sourceFileName) {
        //Arrange
        CompilationDiagnostic template = DIAGNOSTIC;

        //Act
        Throwable failure = catchThrowable(() -> new CompilationDiagnostic(
                template.code(),
                template.phase(),
                message,
                sourceFileName,
                template.range(),
                template.line(),
                template.column()));

        //Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class);
    }
}
