package dev.yazzin.backend.pascal.domain.model;

import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.OptionalInt;
import java.util.Set;
import lombok.NonNull;
import org.antlr.v4.runtime.tree.ParseTree;

/** Records a rendered Jasmin template or instruction attribute with its source nodes and output span. */
public record PascalRenderedFragment(
        int index,
        @NonNull String renderedKind,
        @NonNull OptionalInt parentIndex,
        @NonNull Set<ParseTree> sourceNodes,
        @NonNull SourceSpan span) {
    /** Preserves source-node identity and isolates each occurrence from later observer changes. */
    public PascalRenderedFragment {
        Set<ParseTree> sourceNodesByIdentity = Collections.newSetFromMap(new IdentityHashMap<>());
        sourceNodesByIdentity.addAll(sourceNodes);
        sourceNodes = Collections.unmodifiableSet(sourceNodesByIdentity);
    }
}
