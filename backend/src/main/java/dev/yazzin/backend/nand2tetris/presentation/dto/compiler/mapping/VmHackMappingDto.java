package dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/** Describes one VM pattern and its user-supplied Hack template. */
public record VmHackMappingDto(
        @JsonProperty("vm") @NotBlank String vm,
        @JsonProperty("hack") @NotEmpty List<@NotNull String> hack) {}
