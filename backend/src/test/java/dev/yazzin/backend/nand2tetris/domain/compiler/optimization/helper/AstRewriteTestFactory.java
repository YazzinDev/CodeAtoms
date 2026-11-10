package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.helper;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstRewrite.ExpressionReplacement;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.ArrayList;
import java.util.List;

/** Provides checked classes with independent expressions, nested statements, arrays and object calls for rewrite tests. */
final class AstRewriteTestFactory {
    /** Loads a shared source scenario so rewriting and rendering checks use the same checked AST. */
    static ClassNode checkedExample() {
        return checkedClass(JackSourceTestFactory.optimizationProgram("optimization-rewriting", "RewriteExample.jack")
                .sourceCode());
    }

    /** Checks generated JACK through the real parser and semantic analyzer before comparing ASTs. */
    static ClassNode checkedClass(String sourceCode) {
        JackCompiler compiler =
                new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());
        JackAstCompilationResult compilation = compiler.compile(
                List.of(new SourceDocument("RewriteExample.jack", sourceCode)), CompilationObserver.NONE);
        assertThat(compilation).isInstanceOf(JackAstCompilationResult.Success.class);
        return ((JackAstCompilationResult.Success) compilation).classes().getFirst();
    }

    /** Returns the calculation body whose first two assignments deliberately contain equal-looking expressions. */
    static List<StatementNode> calculationStatements(ClassNode classNodeToInspect) {
        return classNodeToInspect.subroutines().getLast().body().statements();
    }

    /** Builds a known fixture path from the class through its calculation body and the supplied nested nodes. */
    static List<AstNode> calculationPath(ClassNode classNodeToInspect, AstNode... nodesBelowBody) {
        SubroutineNode calculation = classNodeToInspect.subroutines().getLast();
        List<AstNode> nodePath = new ArrayList<>(List.of(classNodeToInspect, calculation, calculation.body()));
        nodePath.addAll(List.of(nodesBelowBody));
        return nodePath;
    }

    /** Captures paths during node enumeration so selecting a test expression requires no second tree search. */
    static List<List<AstNode>> nodePaths(AstNode rootNode) {
        List<List<AstNode>> collectedPaths = new ArrayList<>();
        collectNodePaths(rootNode, new ArrayList<>(), collectedPaths);
        return collectedPaths;
    }

    /** Copies the current traversal path before visiting children so sibling selections have independent paths. */
    private static void collectNodePaths(
            AstNode currentNode, List<AstNode> currentPath, List<List<AstNode>> collectedPaths) {
        currentPath.add(currentNode);
        collectedPaths.add(List.copyOf(currentPath));
        for (AstNode childNode : currentNode.children()) {
            collectNodePaths(childNode, currentPath, collectedPaths);
        }
        currentPath.removeLast();
    }

    /** Supplies an explicit replacement to test the rewrite mechanism without implementing a rule evaluator. */
    static AstOptimizationStep replaceExpression(List<AstNode> nodePath, ExpressionNode replacementExpression) {
        ExpressionNode originalExpression = (ExpressionNode) nodePath.getLast();
        ExpressionReplacement rewrite = new ExpressionReplacement(originalExpression, replacementExpression);
        return new AstRewriter()
                .rewrite(nodePath, OptimizationRule.CONSTANT_FOLDING, "Replace the selected expression.", rewrite)
                .orElseThrow();
    }
}
