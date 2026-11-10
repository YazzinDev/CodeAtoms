package dev.yazzin.backend.shared.presentation.response;

import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationWarningDto;
import dev.yazzin.backend.shared.presentation.dto.trace.CompilationTraceDto;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/** Wraps the HTTP result while preserving the existing raw trace format used by file imports. */
public record CompilationTraceResponse(
        @Schema(description = "Available compilation representations") @NotNull @Valid
        CompilationTraceDto trace,

        @NotNull @Valid List<CompilationWarningDto> warnings) {}
