package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax;

import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import java.util.List;

/** Retains the program's syntax and collected errors inside the Jack compiler boundary. */
public record JackSyntaxResult(List<ParsedJackSource> parsedSources, List<JackCompilationDiagnostic> diagnostics) {
    /** Freezes source order and errors before the coordinator selects the next phase. */
    public JackSyntaxResult {
        parsedSources = List.copyOf(parsedSources);
        diagnostics = List.copyOf(diagnostics);
    }
}
