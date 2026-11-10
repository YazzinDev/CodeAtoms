package dev.yazzin.backend.shared.presentation.dto.compiler.source;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/** Keeps each document's identity and original text together for diagnostics and source mapping. */
public record CompilationSourceDto(
        @NotBlank(message = "sourceFileName must not be blank")
        @Schema(description = "Unique source document name within the request", example = "Main.jack")
        String sourceFileName,

        @NotNull(message = "sourceCode must not be null")
        @Schema(description = "Jack source code", example = "class Main { function int test() { return 0; } }")
        String sourceCode) {}
