package dev.yazzin.backend.shared.domain.model.trace.relation;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import java.util.Set;
import lombok.NonNull;

public record Relation(
        @NonNull RelationId id,
        @NonNull RelationType type,
        @NonNull Set<FragmentId> sources,
        @NonNull Set<FragmentId> targets) {
    /** Keeps endpoint sets immutable and checks which sets may be empty. */
    public Relation {
        sources = Set.copyOf(sources);
        targets = Set.copyOf(targets);

        // An insertion or removal still needs fragments on the side where the change occurs.
        if (sources.isEmpty() && targets.isEmpty()) {
            throw new IllegalArgumentException("A relation needs at least one endpoint");
        }

        // Mapping and containment each connect a source to a target.
        if (type != RelationType.OPTIMIZED_TO && (sources.isEmpty() || targets.isEmpty())) {
            throw new IllegalArgumentException("A " + type + " relation needs both sources and targets");
        }
    }
}
