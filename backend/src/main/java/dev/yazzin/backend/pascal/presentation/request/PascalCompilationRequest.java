package dev.yazzin.backend.pascal.presentation.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.yazzin.backend.shared.presentation.dto.compiler.source.CompilationSourceDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

/** Carries one Pascal source program for compilation. */
public record PascalCompilationRequest(
        @JsonProperty("source") @NotNull @Valid CompilationSourceDto source) {}
