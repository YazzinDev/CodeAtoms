package dev.yazzin.backend.domain.model.compiler.source;

import lombok.NonNull;

/**
 * Keeps diagnostic identity and original source together without treating the name as a file path.
 */
public record SourceDocument(
        @NonNull String sourceFileName, @NonNull String sourceCode) {
    /** Empty source remains valid input here so the parser can report its EOF diagnostic. */
    public SourceDocument {
        if (sourceFileName.isBlank()) {
            throw new IllegalArgumentException("sourceFileName must not be blank");
        }
    }
}
