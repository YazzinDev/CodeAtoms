package dev.yazzin.backend.shared.domain.model.trace.relation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EmptySource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("RelationId string value validation")
class RelationIdTest {
    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t", "\r\n"})
    @DisplayName("RelationId rejects blank string values")
    void rejectsBlankIdentifier(String value) {
        // Arrange
        String invalidValue = value;

        // Act
        Throwable relationFailure = catchThrowable(() -> new RelationId(invalidValue));

        // Assert
        assertThat(relationFailure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("value");
    }

    @Test
    @DisplayName("RelationId rejects a null string value")
    void rejectsNullIdentifier() {
        // Arrange
        String missingValue = null;

        // Act
        Throwable relationFailure = catchThrowable(() -> new RelationId(missingValue));

        // Assert
        assertThat(relationFailure).isInstanceOf(NullPointerException.class).hasMessageContaining("value");
    }
}
