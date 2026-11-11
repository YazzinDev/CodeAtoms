package dev.yazzin.backend.shared.domain.model.diagnostic;

import java.util.Optional;
import lombok.NonNull;

/** Reports a compiler error with an optional phase and source location. */
public record CompilerDiagnostic(
        @NonNull String code,
        @NonNull DiagnosticCategory category,
        @NonNull Optional<String> phase,
        @NonNull String message,
        @NonNull Optional<DiagnosticLocation> location) {
    /** Rejects empty labels so the error can be displayed and classified. */
    public CompilerDiagnostic {
        if (code.isBlank() || message.isBlank() || phase.filter(String::isBlank).isPresent()) {
            throw new IllegalArgumentException("diagnostic code, phase and message must not be blank");
        }
    }
}
