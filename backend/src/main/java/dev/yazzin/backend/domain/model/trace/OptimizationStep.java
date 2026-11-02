package dev.yazzin.backend.domain.model.trace;

import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import lombok.NonNull;

/** Connects one optimization to its before and after representations and transformation relation. */
public record OptimizationStep(
        @NonNull OptimizationRule rule,
        @NonNull String explanation,
        @NonNull String sourceFile,
        @NonNull RepresentationId beforeAst,
        @NonNull RepresentationId beforeJack,
        @NonNull RepresentationId afterAst,
        @NonNull RepresentationId afterJack,
        @NonNull RelationId relationId) {
    /** Keeps history labels and module ownership usable by consumers. */
    public OptimizationStep {
        if (explanation.isBlank() || sourceFile.isBlank()) {
            throw new IllegalArgumentException("Optimization step explanation and source file must not be blank");
        }
    }
}
