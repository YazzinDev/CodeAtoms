package dev.yazzin.backend.nand2tetris.presentation.request;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.shared.presentation.dto.compiler.source.CompilationSourceDto;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Compilation request document ownership")
class CompilationRequestTest {
    @Test
    @DisplayName("Caller changes cannot remove documents from an already constructed request")
    void copiesSourceDocuments() {
        // Arrange
        CompilationSourceDto source = new CompilationSourceDto("Main.jack", "class Main {}");
        List<CompilationSourceDto> sources = new ArrayList<>(List.of(source));
        CompilationRequest request = new CompilationRequest(sources, null, null);

        // Act
        sources.clear();
        Throwable mutationFailure = catchThrowable(() -> request.sources().clear());

        // Assert
        assertThat(request.sources()).containsExactly(source);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
