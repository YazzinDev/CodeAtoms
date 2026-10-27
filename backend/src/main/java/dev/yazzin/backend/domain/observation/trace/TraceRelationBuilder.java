package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/** Extends the observer's relations with structure created during trace projection. */
public final class TraceRelationBuilder {
    private final List<Relation> relations;

    /** Copies the collected relations so projection cannot change the observer snapshot. */
    public TraceRelationBuilder(List<Relation> observedRelations) {
        relations = new ArrayList<>(observedRelations);
    }

    /** Continues the observer's run-local numbering for a new structural or translation edge. */
    public void add(RelationType type, FragmentId source, FragmentId target) {
        RelationId relationId = new RelationId("R_" + relations.size());
        Relation relation = new Relation(relationId, type, Set.of(source), Set.of(target));
        relations.add(relation);
    }

    /** Freezes the complete relation list for validation and export. */
    public List<Relation> relations() {
        return List.copyOf(relations);
    }
}
