package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackProgramSymbolTable;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationDiagnostic;
import java.util.List;

/**
 * Carries the program symbol table with retained subroutine scopes and semantic diagnostics. AST
 * construction reads this table only after semantic checking succeeds for the whole program.
 */
public record JackSemanticResult(JackProgramSymbolTable symbolTable, List<CompilationDiagnostic> diagnostics) {
    /** Keeps diagnostic order stable at the phase boundary. */
    public JackSemanticResult {
        diagnostics = List.copyOf(diagnostics);
    }
}
