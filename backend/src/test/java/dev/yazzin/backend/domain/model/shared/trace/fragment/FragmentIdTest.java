package dev.yazzin.backend.domain.model.shared.trace.fragment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EmptySource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("FragmentId string value validation")
class FragmentIdTest {
    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t", "\r\n"})
    @DisplayName("FragmentId rejects blank string values")
    void rejectsBlankIdentifier(String value) {
        // Arrange
        String invalidValue = value;

        // Act
        Throwable fragmentFailure = catchThrowable(() -> new FragmentId(invalidValue));

        // Assert
        assertThat(fragmentFailure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("value");
    }

    @Test
    @DisplayName("FragmentId rejects a null string value")
    void rejectsNullIdentifier() {
        // Arrange
        String missingValue = null;

        // Act
        Throwable fragmentFailure = catchThrowable(() -> new FragmentId(missingValue));

        // Assert
        assertThat(fragmentFailure).isInstanceOf(NullPointerException.class).hasMessageContaining("value");
    }
}
