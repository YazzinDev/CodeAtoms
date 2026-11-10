package dev.yazzin.backend.domain.model.shared.trace.fragment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Fragment validation")
class FragmentTest {
    private enum PascalFragmentType implements FragmentType {
        PASCAL_ASSIGNMENT
    }

    @Test
    @DisplayName("Fragment rejects a null identifier during construction")
    void rejectsMissingFragmentIdentifierInGeneratedConstructor() {
        // Arrange
        FragmentId missingIdentifier = null;

        // Act
        Throwable failure = catchThrowable(() -> new Fragment(missingIdentifier, PascalFragmentType.PASCAL_ASSIGNMENT));

        // Assert
        assertThat(failure).isInstanceOf(NullPointerException.class).hasMessageContaining("id");
    }

    @Test
    @DisplayName("A fragment accepts a type supplied by another compiler")
    void acceptsProducerDefinedFragmentType() {
        // Arrange
        FragmentType fragmentType = PascalFragmentType.PASCAL_ASSIGNMENT;

        // Act
        Fragment fragment = new Fragment(new FragmentId("P_1"), fragmentType);

        // Assert
        assertThat(fragment.type().name()).isEqualTo("PASCAL_ASSIGNMENT");
    }

    @Test
    @DisplayName("A fragment rejects a blank type identifier")
    void rejectsBlankFragmentType() {
        // Arrange
        FragmentType fragmentType = () -> " \t";

        // Act
        Throwable failure = catchThrowable(() -> new Fragment(new FragmentId("P_1"), fragmentType));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("fragment type");
    }

    @Test
    @DisplayName("A fragment rejects a null type identifier")
    void rejectsNullFragmentTypeIdentifier() {
        // Arrange
        FragmentType fragmentType = () -> null;

        // Act
        Throwable failure = catchThrowable(() -> new Fragment(new FragmentId("P_1"), fragmentType));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("fragment type");
    }
}
