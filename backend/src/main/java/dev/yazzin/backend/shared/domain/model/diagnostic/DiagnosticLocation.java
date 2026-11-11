package dev.yazzin.backend.shared.domain.model.diagnostic;

import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.Optional;
import lombok.NonNull;

/** Locates a diagnostic in one source document with optional text and line positions. */
public record DiagnosticLocation(
        @NonNull String sourceFileName,
        @NonNull Optional<SourceSpan> range,
        @NonNull Optional<SourcePosition> position) {
    /** Keeps the source name usable for navigation. */
    public DiagnosticLocation {
        if (sourceFileName.isBlank()) {
            throw new IllegalArgumentException("sourceFileName must not be blank");
        }
    }
}
