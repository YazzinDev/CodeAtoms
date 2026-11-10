package dev.yazzin.backend.domain.compiler.jack.analysis.syntax;

import dev.yazzin.backend.domain.model.nand2tetris.diagnostic.CompilationDiagnostic;
import java.util.List;

/** Retains the program's syntax and collected errors inside the Jack compiler boundary. */
public record JackSyntaxResult(List<ParsedJackSource> parsedSources, List<CompilationDiagnostic> diagnostics) {
    /** Freezes source order and errors before the coordinator selects the next phase. */
    public JackSyntaxResult {
        parsedSources = List.copyOf(parsedSources);
        diagnostics = List.copyOf(diagnostics);
    }
}
