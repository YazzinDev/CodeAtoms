package dev.yazzin.backend.domain.model.compiler.source;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("SourceSpan inclusive offset validation")
class SourceSpanTest {
    @ParameterizedTest
    @CsvSource({"-1, 0", "0, -1", "2, 1"})
    @DisplayName("Source spans reject negative or reversed inclusive offsets")
    void rejectsInvalidSourceSpanBounds(int startOffset, int endOffset) {
        // Arrange
        int invalidStart = startOffset;
        int invalidEnd = endOffset;

        // Act
        Throwable failure = catchThrowable(() -> new SourceSpan(invalidStart, invalidEnd));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Equal start and end offsets represent one valid character")
    void acceptsSingleCharacterRanges() {
        // Arrange
        int characterOffset = 0;

        // Act
        SourceSpan span = new SourceSpan(characterOffset, characterOffset);

        // Assert
        assertThat(span).isEqualTo(new SourceSpan(0, 0));
    }
}
