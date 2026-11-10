package dev.yazzin.backend.domain.observation.compiler;

import dev.yazzin.backend.domain.model.nand2tetris.fragment.JackFragmentType;
import dev.yazzin.backend.domain.model.shared.source.SourceDocument;
import dev.yazzin.backend.domain.model.shared.source.SourceSpan;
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
