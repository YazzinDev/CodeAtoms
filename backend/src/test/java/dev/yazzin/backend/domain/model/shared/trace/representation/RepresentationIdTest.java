package dev.yazzin.backend.domain.model.shared.trace.representation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EmptySource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("RepresentationId string value validation")
class RepresentationIdTest {
    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t", "\r\n"})
    @DisplayName("RepresentationId rejects blank string values")
    void rejectsBlankIdentifier(String value) {
        // Arrange
        String invalidValue = value;

        // Act
        Throwable representationFailure = catchThrowable(() -> new RepresentationId(invalidValue));

        // Assert
        assertThat(representationFailure)
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("value");
    }

    @Test
    @DisplayName("RepresentationId rejects a null string value")
    void rejectsNullIdentifier() {
        // Arrange
        String missingValue = null;

        // Act
        Throwable representationFailure = catchThrowable(() -> new RepresentationId(missingValue));

        // Assert
        assertThat(representationFailure)
                .isInstanceOf(NullPointerException.class)
                .hasMessageContaining("value");
    }
}
