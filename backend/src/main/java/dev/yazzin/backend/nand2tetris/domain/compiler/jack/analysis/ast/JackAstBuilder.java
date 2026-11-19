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
    /** Builds one class AST per checked document in source order. */
    public List<ClassNode> build(
            List<ParsedJackSource> parsedSources, JackProgramSymbolTable symbolTable, CompilationObserver observer) {
        return parsedSources.stream()
                .map(parsedSource -> {
                    JackAstBuilderVisitor visitor = new JackAstBuilderVisitor(symbolTable, parsedSource, observer);
                    JackParser.ClassDeclarationContext classDeclarationContext =
                            parsedSource.tree().classDeclaration();
                    return visitor.visitClassDeclaration(classDeclarationContext);
                })
                .toList();
    }
}
