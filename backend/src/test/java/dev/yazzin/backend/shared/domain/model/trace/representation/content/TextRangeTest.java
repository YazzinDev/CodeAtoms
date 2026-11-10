package dev.yazzin.backend.shared.domain.model.trace.representation.content;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("TextRange inclusive offset validation")
class TextRangeTest {
    @ParameterizedTest
    @CsvSource({"-1, 0", "0, -1", "2, 1"})
    @DisplayName("Text ranges reject negative or reversed inclusive offsets")
    void rejectsInvalidTextRangeBounds(int startOffset, int endOffset) {
        // Arrange
        int invalidStart = startOffset;
        int invalidEnd = endOffset;

        // Act
        Throwable failure = catchThrowable(() -> new TextRange(invalidStart, invalidEnd));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Equal start and end offsets represent one valid character")
    void acceptsSingleCharacterRanges() {
        // Arrange
        int characterOffset = 0;

        // Act
        TextRange range = new TextRange(characterOffset, characterOffset);

        // Assert
        assertThat(range).isEqualTo(new TextRange(0, 0));
    }
}
