package dev.yazzin.backend.shared.domain.model.trace;

import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import java.util.List;
import lombok.NonNull;

/** Connects one optimization to its before and after representations and transformation relation. */
public record OptimizationStep(
        @NonNull String rule,
        @NonNull String explanation,
        @NonNull String sourceFile,
        @NonNull List<RepresentationId> beforeRepresentationIds,
        @NonNull List<RepresentationId> afterRepresentationIds,
        @NonNull RelationId changeRelationId) {
    /** Keeps state references and history labels valid and immutable. */
    public OptimizationStep {
        beforeRepresentationIds = List.copyOf(beforeRepresentationIds);
        afterRepresentationIds = List.copyOf(afterRepresentationIds);
        if (beforeRepresentationIds.isEmpty()
                || afterRepresentationIds.isEmpty()
                || beforeRepresentationIds.stream().distinct().count() != beforeRepresentationIds.size()
                || afterRepresentationIds.stream().distinct().count() != afterRepresentationIds.size()) {
            throw new IllegalArgumentException("Optimization step representations must be nonempty and distinct");
        }
        if (rule.isBlank() || explanation.isBlank() || sourceFile.isBlank()) {
            throw new IllegalArgumentException("Optimization step rule, explanation and source file must not be blank");
        }
    }
}
