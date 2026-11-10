package dev.yazzin.backend.domain.model.nand2tetris.diagnostic;

import dev.yazzin.backend.domain.model.shared.source.SourceSpan;
import java.util.Optional;
import lombok.NonNull;

/** A compiler error. EOF has a position but no nonempty source range. */
public record CompilationDiagnostic(
        @NonNull DiagnosticCode code,
        @NonNull CompilationPhase phase,
        @NonNull String message,
        @NonNull String sourceFileName,
        @NonNull Optional<SourceSpan> range,
        int line,
        int column) {
    public CompilationDiagnostic {
        if (message.isBlank()) {
            throw new IllegalArgumentException("message must not be blank");
        }
        if (sourceFileName.isBlank()) {
            throw new IllegalArgumentException("sourceFileName must not be blank");
        }
        if (line < 1) {
            throw new IllegalArgumentException("line must be positive");
        }
        if (column < 1) {
            throw new IllegalArgumentException("column must be positive");
        }
    }
}
