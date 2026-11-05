package dev.yazzin.backend.domain.model.compiler.source;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("SourcePosition coordinate validation")
class SourcePositionTest {
    @ParameterizedTest
    @CsvSource({"0, 1", "-1, 1", "1, 0", "1, -1"})
    @DisplayName("SourcePosition requires positive lines and columns")
    void rejectsInvalidSourceCoordinates(int line, int column) {
        // Arrange
        int invalidLine = line;
        int invalidColumn = column;

        // Act
        Throwable positionFailure = catchThrowable(() -> new SourcePosition(invalidLine, invalidColumn));

        // Assert
        assertThat(positionFailure).isInstanceOf(IllegalArgumentException.class);
    }
}
