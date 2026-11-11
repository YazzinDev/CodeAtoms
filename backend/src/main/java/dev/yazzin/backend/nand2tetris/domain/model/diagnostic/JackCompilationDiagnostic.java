package dev.yazzin.backend.nand2tetris.domain.model.diagnostic;

import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.Optional;
import lombok.NonNull;

/** A JACK compiler error. EOF has a position but no nonempty source range. */
public record JackCompilationDiagnostic(
        @NonNull DiagnosticCode code,
        @NonNull CompilationPhase phase,
        @NonNull String message,
        @NonNull String sourceFileName,
        @NonNull Optional<SourceSpan> range,
        int line,
        int column) {
    public JackCompilationDiagnostic {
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
