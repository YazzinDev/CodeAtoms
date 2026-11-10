package dev.yazzin.backend.domain.model.nand2tetris.jack;

import dev.yazzin.backend.domain.model.nand2tetris.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes.ClassNode;
import java.util.List;
import lombok.NonNull;

/**
 * Publishes all resolved function bodies together, or only the program's syntax or semantic
 * diagnostics.
 */
public sealed interface JackAstCompilationResult
        permits JackAstCompilationResult.Success, JackAstCompilationResult.Failure {
    record Success(@NonNull List<ClassNode> classes) implements JackAstCompilationResult {
        /** Keeps the resolved program stable for later code generation. */
        public Success {
            classes = List.copyOf(classes);
        }
    }

    record Failure(@NonNull List<CompilationDiagnostic> diagnostics) implements JackAstCompilationResult {
        /** A failed analysis must explain its failure and cannot expose a partial success. */
        public Failure {
            diagnostics = List.copyOf(diagnostics);
            if (diagnostics.isEmpty()) {
                throw new IllegalArgumentException("An analysis failure needs diagnostics");
            }
        }
    }
}
