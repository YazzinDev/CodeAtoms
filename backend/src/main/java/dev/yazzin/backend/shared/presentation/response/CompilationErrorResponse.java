package dev.yazzin.backend.shared.presentation.response;

import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/** Gives every compilation error a diagnostic body without a partial success trace. */
public record CompilationErrorResponse(
        @Schema(description = "Errors reported for the request or compilation") @NotEmpty @Valid
        List<@NotNull CompilationDiagnosticDto> diagnostics) {
    /** Keeps the response stable after it has been handed to HTTP serialization. */
    public CompilationErrorResponse {
        diagnostics = List.copyOf(diagnostics);
    }
}
