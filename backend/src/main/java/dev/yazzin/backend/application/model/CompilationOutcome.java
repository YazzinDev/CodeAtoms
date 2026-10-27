package dev.yazzin.backend.application.model;

import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import java.util.List;
import lombok.NonNull;

/** Separates a completed trace from compiler errors without exposing HTTP or DTO types. */
public sealed interface CompilationOutcome {
    record Success(@NonNull CompilationTrace trace) implements CompilationOutcome {}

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
