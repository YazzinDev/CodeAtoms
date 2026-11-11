package dev.yazzin.backend.pascal.domain.observation.trace;

import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import java.util.List;
import lombok.NonNull;

/** Holds one Pascal run's collected fragments, text ranges and relations for trace projection. */
public record PascalCompilationObservations(
        @NonNull List<PascalTextFragment> sourceFragments,
        @NonNull List<PascalTreeFragment> treeFragments,
        @NonNull List<PascalTextFragment> jasminFragments,
        @NonNull List<Relation> relations) {
    /** Isolates the snapshot from later collector changes and exposes read-only lists. */
    public PascalCompilationObservations {
        sourceFragments = List.copyOf(sourceFragments);
        treeFragments = List.copyOf(treeFragments);
        jasminFragments = List.copyOf(jasminFragments);
        relations = List.copyOf(relations);
    }
}
