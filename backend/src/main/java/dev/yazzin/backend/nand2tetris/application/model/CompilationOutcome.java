package dev.yazzin.backend.nand2tetris.application.model;

import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import java.util.List;
import lombok.NonNull;

/** Separates a completed trace from compiler errors without exposing HTTP or DTO types. */
public sealed interface CompilationOutcome {
    record Success(@NonNull CompilationTrace trace, @NonNull List<CompilationWarning> warnings)
            implements CompilationOutcome {
        /** Keeps warnings stable after the result is returned. */
        public Success {
            warnings = List.copyOf(warnings);
        }
    }

    record Failure(@NonNull List<CompilationDiagnostic> diagnostics) implements CompilationOutcome {
        /** Prevents an empty failure or later mutation from changing the outcome seen by the caller. */
        public Failure {
            diagnostics = List.copyOf(diagnostics);
            if (diagnostics.isEmpty()) {
                throw new IllegalArgumentException("A compilation failure must contain diagnostics");
            }
        }
    }
}
