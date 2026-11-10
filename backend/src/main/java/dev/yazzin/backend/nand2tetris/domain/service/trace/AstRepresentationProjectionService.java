package dev.yazzin.backend.nand2tetris.domain.service.trace;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.AstFragment;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.representation.*;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeNode;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/**
 * Builds an AST or OPTIMIZED_AST tree representation for one class in the trace.
 * Uses the collected AST fragments and labels each node for display.
 */
public final class AstRepresentationProjectionService {
    /** Returns the class as a tree representation using its collected fragments. */
    public Representation project(
            ClassNode classNodeToProject,
            SourceDocument source,
            RepresentationId representationId,
            String displayName,
            List<AstFragment> observedFragments) {
        Map<AstNode, Fragment> fragmentsByNode = indexAstFragments(observedFragments);
        List<Fragment> fragments = new ArrayList<>();
        TreeNode root = projectNode(classNodeToProject, fragmentsByNode, fragments);
        TreeContent content = new TreeContent(List.of(root));
        return new Representation(representationId, displayName, content, fragments, List.of(source.sourceFileName()));
    }

    /** Maps each AST node object to its fragment so nodes with equal values remain separate. */
    private Map<AstNode, Fragment> indexAstFragments(List<AstFragment> observedFragments) {
        Map<AstNode, Fragment> fragmentsByNode = new IdentityHashMap<>();
        observedFragments.forEach(observed -> fragmentsByNode.put(observed.node(), observed.fragment()));
        return fragmentsByNode;
    }

    /** Builds a display tree node and its children from the AST, reusing their collected fragments. */
    private TreeNode projectNode(AstNode node, Map<AstNode, Fragment> fragmentsByNode, List<Fragment> fragments) {
        Fragment fragment = Objects.requireNonNull(fragmentsByNode.get(node), "AST node was not observed");
        fragments.add(fragment);
        List<TreeNode> children = new ArrayList<>();
        for (AstNode child : node.children()) {
            TreeNode childTree = projectNode(child, fragmentsByNode, fragments);
            children.add(childTree);
        }
        return new TreeNode(fragment.id(), label(node), children);
    }

    /** Returns the label shown for an AST node, such as its class name, operator or literal value. */
    private String label(AstNode node) {
        return switch (node) {
            case ClassNode root -> "Class " + root.name();
            case SubroutineNode subroutine ->
                displayCategory(subroutine.subroutineSymbol().kind())
                        + " "
                        + subroutine.subroutineSymbol().qualifiedName();
            case VariableDeclarationNode declaration ->
                displayCategory(declaration.variableSymbol().kind())
                        + " "
                        + declaration.variableSymbol().type().name()
                        + " "
                        + declaration.variableSymbol().variableName();
            case StatementBlockNode ignored -> "Statements";
            case LetStatementNode ignored -> "Let";
            case IfStatementNode ignored -> "If";
            case WhileStatementNode ignored -> "While";
            case DoStatementNode ignored -> "Do";
            case ReturnStatementNode ignored -> "Return";
            case AssignmentTargetNode target ->
                "Target " + target.variableSymbol().variableName();
            case BinaryExpressionNode ignored -> "Binary expression";
            case UnaryExpressionNode ignored -> "Unary expression";
            case ArrayAccessNode array -> "Array " + array.variableSymbol().variableName();
            case SubroutineCallNode call -> "Call " + call.targetSubroutine().qualifiedName();
            case VariableReferenceNode reference ->
                "Variable " + reference.variableSymbol().variableName();
            case OperatorNode operator -> "Operator " + displayCategory(operator.operator());
            case IntegerLiteralNode literal -> "Integer " + literal.literalValue();
            case StringLiteralNode literal -> "String \"" + literal.literalValue() + "\"";
            case KeywordConstantNode keyword -> "Keyword " + displayCategory(keyword.constant());
        };
    }

    /** Makes compiler categories readable while preserving source identifiers and literals. */
    private String displayCategory(Enum<?> category) {
        String words = category.name().toLowerCase(Locale.ROOT).replace('_', ' ');
        return Character.toUpperCase(words.charAt(0)) + words.substring(1);
    }
}
