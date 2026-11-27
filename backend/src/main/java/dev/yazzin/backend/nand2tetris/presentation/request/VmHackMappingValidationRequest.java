package dev.yazzin.backend.nand2tetris.presentation.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.VmHackMappingDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

/** Carries exactly one user template for semantic validation. */
public record VmHackMappingValidationRequest(
        @JsonProperty("mapping") @NotNull @Valid VmHackMappingDto mapping) {}
