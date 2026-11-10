package dev.yazzin.backend.nand2tetris.presentation.request;

import com.fasterxml.jackson.annotation.JsonIgnore;
import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.optimization.OptimizationRuleDto;
import dev.yazzin.backend.shared.presentation.dto.compiler.source.CompilationSourceDto;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Groups the source documents of one program into a single compilation request. */
public record CompilationRequest(
        @Schema(description = "Jack source documents compiled together. Document names must be unique.")
        @NotEmpty(message = "sources must contain at least one source")
        @Valid
        List<@NotNull(message = "sources must not contain null entries") CompilationSourceDto> sources,

        @Schema(
                description =
                        "Enabled optimization rules. Omission enables all rules. An empty list disables optimization.")
        List<@NotNull OptimizationRuleDto> enabledOptimizationRules) {
    /** Creates a compilation request with all optimization rules enabled. */
    public CompilationRequest(List<CompilationSourceDto> sources) {
        this(sources, null);
    }
    /** Copies submitted lists while preserving invalid entries for validation and defaults omitted rules to all rules. */
    public CompilationRequest {
        enabledOptimizationRules = enabledOptimizationRules == null
                ? List.of(OptimizationRuleDto.values())
                : Collections.unmodifiableList(new ArrayList<>(enabledOptimizationRules));
        if (sources != null) {
            sources = Collections.unmodifiableList(new ArrayList<>(sources));
        }
    }

    /** Unique document names make each diagnostic and source range unambiguous within the request. */
    @JsonIgnore
    @AssertTrue(message = "sourceFileName must be unique within sources")
    public boolean isSourceNamingUnambiguous() {
        if (sources == null) {
            return true;
        }
        Set<String> names = new HashSet<>();
        for (CompilationSourceDto source : sources) {
            if (source != null && source.sourceFileName() != null && !names.add(source.sourceFileName())) {
                return false;
            }
        }
        return true;
    }
}
