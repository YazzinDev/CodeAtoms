package dev.yazzin.backend.domain.observation.compiler;

import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.trace.fragment.JackFragmentType;
import lombok.NonNull;

/** A source construct identified by its document, JACK fragment type and character range. */
public record SourceOccurrence(
        @NonNull SourceDocument document,
        @NonNull JackFragmentType type,
        @NonNull SourceSpan span) {
    /** Rejects a range that extends beyond the source text. */
    public SourceOccurrence {
        if (span.endOffset() >= document.sourceCode().length()) {
            throw new IllegalArgumentException("Invalid source occurrence");
        }
    }
}
