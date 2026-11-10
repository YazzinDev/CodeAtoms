package dev.yazzin.backend.domain.model.shared.trace;

import dev.yazzin.backend.domain.model.shared.trace.relation.Relation;
import dev.yazzin.backend.domain.model.shared.trace.representation.Representation;
import java.util.List;
import lombok.NonNull;

public record CompilationTrace(
        @NonNull List<Representation> representations,
        @NonNull List<Relation> relations,
        @NonNull List<OptimizationStep> optimizationSteps) {
    public CompilationTrace {
        representations = List.copyOf(representations);
        relations = List.copyOf(relations);
        optimizationSteps = List.copyOf(optimizationSteps);
    }
}
