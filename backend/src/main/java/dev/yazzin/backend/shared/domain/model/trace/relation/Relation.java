package dev.yazzin.backend.shared.domain.model.trace.relation;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import java.util.Set;
import lombok.NonNull;

public record Relation(
        @NonNull RelationId id,
        @NonNull RelationType type,
        @NonNull Set<FragmentId> sources,
        @NonNull Set<FragmentId> targets) {
    public Relation {
        sources = Set.copyOf(sources);
        targets = Set.copyOf(targets);
    }
}
