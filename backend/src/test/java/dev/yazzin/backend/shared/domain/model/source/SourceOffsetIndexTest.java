package dev.yazzin.backend.shared.domain.model.source;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Original source offsets and diagnostic positions")
class SourceOffsetIndexTest {
    @Test
    @DisplayName("Converts code-point ranges and positions to UTF-16 after a supplementary character")
    void convertsCodePointOffsetsToUtf16() {
        // Arrange
        SourceOffsetIndex offsets = new SourceOffsetIndex("a\uD801\uDC00b");

        // Act
        Optional<SourceSpan> supplementaryCharacter = offsets.spanFromCodePoints(1, 2);
        Optional<SourceSpan> followingCharacter = offsets.spanFromCodePoints(2, 3);
        SourcePosition followingPosition = offsets.positionFromCodePoints(2);

        // Assert
        assertThat(supplementaryCharacter).contains(new SourceSpan(1, 2));
        assertThat(followingCharacter).contains(new SourceSpan(3, 3));
        assertThat(followingPosition).isEqualTo(new SourcePosition(1, 4));
    }

    @Test
    @DisplayName("A code-point EOF has a position without a selectable range")
    void positionsCodePointEof() {
        // Arrange
        SourceOffsetIndex offsets = new SourceOffsetIndex("\uD801\uDC00\r\n");

        // Act
        Optional<SourceSpan> span = offsets.spanFromCodePoints(3, 3);
        SourcePosition position = offsets.positionFromCodePoints(3);

        // Assert
        assertThat(span).isEmpty();
        assertThat(position).isEqualTo(new SourcePosition(2, 1));
    }

    @Test
    @DisplayName("Uses original source offsets for inclusive spans and one-based positions")
    void indexesOriginalSourceText() {
        // Arrange
        SourceOffsetIndex offsets = new SourceOffsetIndex("/*a*/ class Main {}");

        // Act
        Optional<SourceSpan> span = offsets.span(6, 11);
        SourcePosition position = offsets.position(6);

        // Assert
        assertThat(span).contains(new SourceSpan(6, 10));
        assertThat(position).isEqualTo(new SourcePosition(1, 7));
    }

    @Test
    @DisplayName("Preserves CRLF offsets while counting CRLF as one diagnostic line break")
    void countsOriginalCrLfUnitsAndOneLineBreak() {
        // Arrange
        SourceOffsetIndex offsets = new SourceOffsetIndex("class Main {\r\n  @");

        // Act
        Optional<SourceSpan> span = offsets.span(16, 17);
        SourcePosition position = offsets.position(16);

        // Assert
        assertThat(span).contains(new SourceSpan(16, 16));
        assertThat(position).isEqualTo(new SourcePosition(2, 3));
    }

    @Test
    @DisplayName("Counts LF and standalone CR as line breaks in the original text")
    void supportsBothSingleCharacterLineEndings() {
        // Arrange
        SourceOffsetIndex offsets = new SourceOffsetIndex("a\nb\rc");

        // Act
        SourcePosition lastLine = offsets.position(4);

        // Assert
        assertThat(lastLine).isEqualTo(new SourcePosition(3, 1));
    }

    @Test
    @DisplayName("EOF after CRLF has a position but no selectable span")
    void positionsEofWithoutCreatingAnEmptySpan() {
        // Arrange
        SourceOffsetIndex offsets = new SourceOffsetIndex("x\r\n");

        // Act
        Optional<SourceSpan> span = offsets.span(3, 3);
        SourcePosition eofPosition = offsets.position(3);

        // Assert
        assertThat(span).isEmpty();
        assertThat(eofPosition).isEqualTo(new SourcePosition(2, 1));
    }

    @Test
    @DisplayName("Empty source still has a valid initial boundary")
    void indexesEmptySource() {
        // Arrange
        SourceOffsetIndex offsets = new SourceOffsetIndex("");

        // Act
        Optional<SourceSpan> span = offsets.span(0, 0);
        SourcePosition position = offsets.position(0);

        // Assert
        assertThat(span).isEmpty();
        assertThat(position).isEqualTo(new SourcePosition(1, 1));
    }

    @ParameterizedTest
    @CsvSource({"-1, 0", "0, 2", "1, 0", "2, 2"})
    @DisplayName("Rejects negative, reversed and out-of-source UTF-16 ranges")
    void rejectsInvalidSourceBoundaries(int startBoundary, int endBoundary) {
        // Arrange
        SourceOffsetIndex offsets = new SourceOffsetIndex("x");

        // Act
        Throwable invalidBoundary = catchThrowable(() -> offsets.span(startBoundary, endBoundary));

        // Assert
        assertThat(invalidBoundary).isInstanceOf(IndexOutOfBoundsException.class);
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, 2})
    @DisplayName("Rejects diagnostic positions before the source or beyond EOF")
    void rejectsPositionsOutsideSource(int offset) {
        // Arrange
        SourceOffsetIndex offsets = new SourceOffsetIndex("x");

        // Act
        Throwable invalidPosition = catchThrowable(() -> offsets.position(offset));

        // Assert
        assertThat(invalidPosition).isInstanceOf(IndexOutOfBoundsException.class);
    }
}
