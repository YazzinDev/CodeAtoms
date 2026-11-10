package dev.yazzin.backend.domain.model.shared.trace.representation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.shared.trace.representation.content.TextContent;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class RepresentationDisplayNameTest {
    @Test
    @DisplayName("Rejects a blank display name")
    void rejectsBlankDisplayName() {
        // Act
        Throwable failure = catchThrowable(() -> new Representation(
                new RepresentationId("SOURCE"),
                " ",
                new TextContent("", List.of(), List.of(), Optional.empty()),
                List.of(),
                List.of()));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("displayName");
    }
}
