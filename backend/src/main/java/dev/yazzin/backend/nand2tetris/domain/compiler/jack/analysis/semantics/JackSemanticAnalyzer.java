package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.diagnostics.JackSemanticDiagnostics;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackProgramSymbolTable;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.visitors.JackDeclarationCollectorVisitor;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.visitors.JackSemanticVisitor;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.ParsedJackSource;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParser;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import java.util.List;

/**
 * Checks program-wide declarations before subroutine bodies and leaves AST construction separate.
 */
public final class JackSemanticAnalyzer {
    /** Keeps program declarations and subroutine scopes local to this analysis run. */
    public JackSemanticResult analyze(List<ParsedJackSource> parsedSources) {
        List<SemanticAnalysisContext> analysisContexts = createSemanticAnalysisContexts(parsedSources);
        JackProgramSymbolTable symbolTable = new JackProgramSymbolTable();
        collectDeclarations(analysisContexts, symbolTable);
        symbolTable.includeStandardLibrary();
        checkSemantics(analysisContexts, symbolTable);
        List<JackCompilationDiagnostic> diagnostics = collectDiagnostics(analysisContexts);
        return new JackSemanticResult(symbolTable, diagnostics);
    }

    /**
     * Keeps each source together with its document-specific diagnostics without an extra lookup map.
     */
    private List<SemanticAnalysisContext> createSemanticAnalysisContexts(List<ParsedJackSource> parsedSources) {
        return parsedSources.stream()
                .map(parsedSource -> {
                    JackSemanticDiagnostics diagnostics = new JackSemanticDiagnostics(parsedSource.source());
                    return new SemanticAnalysisContext(parsedSource, diagnostics);
                })
                .toList();
    }

    /** Makes forward and cross-file call targets available before any subroutine body is visited. */
    private void collectDeclarations(
            List<SemanticAnalysisContext> analysisContexts, JackProgramSymbolTable symbolTable) {
        for (SemanticAnalysisContext analysisContext : analysisContexts) {
            JackDeclarationCollectorVisitor visitor =
                    new JackDeclarationCollectorVisitor(symbolTable, analysisContext.diagnostics());
            JackParser.CompilationUnitContext parsedTree =
                    analysisContext.parsedSource().tree();
            visitor.visit(parsedTree);
        }
    }

    /** Checks all sources even when an earlier declaration or body has errors. */
    private void checkSemantics(List<SemanticAnalysisContext> analysisContexts, JackProgramSymbolTable symbolTable) {
        for (SemanticAnalysisContext analysisContext : analysisContexts) {
            JackSemanticVisitor visitor = new JackSemanticVisitor(symbolTable, analysisContext.diagnostics());
            JackParser.CompilationUnitContext parsedTree =
                    analysisContext.parsedSource().tree();
            visitor.visit(parsedTree);
        }
    }

    /** Preserves request order across files and discovery order within each file. */
    private List<JackCompilationDiagnostic> collectDiagnostics(List<SemanticAnalysisContext> analysisContexts) {
        return analysisContexts.stream()
                .flatMap(analysisContext -> {
                    List<JackCompilationDiagnostic> sourceDiagnostics =
                            analysisContext.diagnostics().diagnostics();
                    return sourceDiagnostics.stream();
                })
                .toList();
    }

    /** Keeps one parsed source together with its semantic diagnostics. */
    private record SemanticAnalysisContext(ParsedJackSource parsedSource, JackSemanticDiagnostics diagnostics) {}
}
