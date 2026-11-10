package dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic;

import com.fasterxml.jackson.annotation.JsonInclude;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TextRangeDto;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

/** Omits unavailable source details for request errors instead of inventing compiler positions. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record CompilationDiagnosticDto(
        @Schema(description = "Diagnostic code", example = "SYNTAX_ERROR") @NotBlank
        String code,

        @Schema(description = "Compiler phase, when available", example = "PARSING")
        String phase,

        @Schema(
                description = "Explanation of the error",
                example =
                        "mismatched input '<EOF>' expecting {'constructor', 'function', 'method', 'field', 'static', '}'}")
        @NotBlank
        String message,

        @Schema(description = "Source document containing the error", example = "Main.jack")
        String sourceFileName,

        @Schema(description = "Inclusive source offsets, when available") @Valid
        TextRangeDto range,

        @Schema(description = "One-based source line", example = "1") @Positive
        Integer line,

        @Schema(description = "One-based source column", example = "13") @Positive
        Integer column) {}
