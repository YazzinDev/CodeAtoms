package dev.yazzin.backend.domain.model.trace.representation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.trace.representation.content.TextContent;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EmptySource;
import org.junit.jupiter.params.provider.ValueSource;

class RepresentationStageTest {
    @Test
    void preservesProducerDefinedStage() {
        // Arrange
        String stage = "PASCAL_SOURCE";

        // Act
        Representation representation = new Representation(
                new RepresentationId("SOURCE"),
                stage,
                "Pascal source",
                0,
                new TextContent("", List.of(), List.of(), Optional.empty()),
                List.of(),
                List.of());

        // Assert
        assertThat(representation.stage()).isEqualTo(stage);
    }

    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t", "\r\n"})
    void rejectsBlankStage(String stage) {
        // Act
        Throwable failure = catchThrowable(() -> new Representation(
                new RepresentationId("SOURCE"),
                stage,
                "Pascal source",
                0,
                new TextContent("", List.of(), List.of(), Optional.empty()),
                List.of(),
                List.of()));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("stage");
    }
}
