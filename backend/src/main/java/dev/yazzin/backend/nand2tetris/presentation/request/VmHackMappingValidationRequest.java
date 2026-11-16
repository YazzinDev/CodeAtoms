package dev.yazzin.backend.nand2tetris.presentation.request;

import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.VmHackMappingDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

/** Carries exactly one user template for semantic validation. */
public record VmHackMappingValidationRequest(@NotNull @Valid VmHackMappingDto mapping) {}
