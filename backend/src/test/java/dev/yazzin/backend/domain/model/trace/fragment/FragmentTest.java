package dev.yazzin.backend.domain.model.trace.fragment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Fragment identifier validation")
class FragmentTest {
    @Test
    @DisplayName("Fragment rejects a null identifier during construction")
    void rejectsMissingFragmentIdentifierInGeneratedConstructor() {
        // Arrange
        FragmentId missingIdentifier = null;

        // Act
        Throwable failure = catchThrowable(() -> new Fragment(missingIdentifier, JackFragmentType.INTEGER_CONSTANT));

        // Assert
        assertThat(failure).isInstanceOf(NullPointerException.class).hasMessageContaining("id");
    }
}
