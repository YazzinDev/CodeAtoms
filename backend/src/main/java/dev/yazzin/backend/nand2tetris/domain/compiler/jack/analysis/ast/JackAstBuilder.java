package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.visitors.JackAstBuilderVisitor;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackProgramSymbolTable;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.ParsedJackSource;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParser;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.List;

/** Builds class ASTs with a fresh visitor for each source document. */
public final class JackAstBuilder {
    /** Passes the original document and observer to each AST visitor. */
    public List<ClassNode> build(
            List<ParsedJackSource> sources, JackProgramSymbolTable symbolTable, CompilationObserver observer) {
        return sources.stream()
                .map(source -> {
                    JackAstBuilderVisitor visitor = new JackAstBuilderVisitor(symbolTable, source.source(), observer);
                    JackParser.ClassDeclarationContext classDeclarationContext =
                            source.tree().classDeclaration();
                    return visitor.visitClassDeclaration(classDeclarationContext);
                })
                .toList();
    }
}
