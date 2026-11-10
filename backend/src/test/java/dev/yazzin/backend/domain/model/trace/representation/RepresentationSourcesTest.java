package dev.yazzin.backend.domain.model.trace.representation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.trace.representation.content.TextContent;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EmptySource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Representation source names must be nonblank")
class RepresentationSourcesTest {
    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t", "\r\n"})
    @DisplayName("Rejects blank filenames without changing or trimming the supplied value")
    void rejectsBlankSourceFile(String sourceFile) {
        // Arrange
        RepresentationId representationId = new RepresentationId("JACK_MAIN");
        TextContent content = new TextContent("", List.of(), List.of(), Optional.empty());

        // Act
        Throwable failure = catchThrowable(() -> new Representation(
                representationId, JackCompilationStages.JACK, "Jack", 0, content, List.of(), List.of(sourceFile)));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("sources");
    }

    @Test
    @DisplayName("Rejects a source name assigned more than once")
    void rejectsDuplicateSources() {
        RepresentationId representationId = new RepresentationId("JACK_MAIN");
        TextContent content = new TextContent("", List.of(), List.of(), Optional.empty());

        Throwable failure = catchThrowable(() -> new Representation(
                representationId,
                JackCompilationStages.JACK,
                "Jack",
                0,
                content,
                List.of(),
                List.of("Main.jack", "Main.jack")));

        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("sources");
    }
}
