package dev.yazzin.backend.pascal.domain.model;

import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import java.util.List;
import lombok.NonNull;
import org.antlr.v4.runtime.tree.ParseTree;

/** Separates a complete Pascal compilation from source errors. */
public sealed interface PascalCompilationResult {
    record Success(@NonNull ParseTree parseTree, @NonNull String jasmin) implements PascalCompilationResult {}

    record Failure(@NonNull List<CompilerDiagnostic> diagnostics) implements PascalCompilationResult {
        /** Requires at least one error to explain a failed compilation. */
        public Failure {
            diagnostics = List.copyOf(diagnostics);
            if (diagnostics.isEmpty()) {
                throw new IllegalArgumentException("A Pascal compilation failure needs diagnostics");
            }
        }
    }
}
