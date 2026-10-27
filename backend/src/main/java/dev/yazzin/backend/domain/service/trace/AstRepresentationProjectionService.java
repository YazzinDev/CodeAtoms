package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeNode;
import dev.yazzin.backend.domain.observation.trace.AstFragment;
import dev.yazzin.backend.domain.observation.trace.TraceRelationBuilder;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/** Projects actual AST children using the fragment IDs already assigned by the observer. */
public final class AstRepresentationProjectionService {
    /** Builds one class tree and its identical CONTAINS hierarchy without recreating fragments. */
    public Representation project(
            ClassNode classNode,
            SourceDocument source,
            RepresentationId representationId,
            List<AstFragment> observedFragments,
            TraceRelationBuilder relations) {
        Map<AstNode, Fragment> fragmentsByNode = new IdentityHashMap<>();
        observedFragments.forEach(observed -> fragmentsByNode.put(observed.node(), observed.fragment()));
        List<Fragment> fragments = new ArrayList<>();
        TreeNode root = projectNode(classNode, fragmentsByNode, fragments, relations);
        TreeContent content = new TreeContent(List.of(root));
        return new Representation(
                representationId, Stage.AST, 1, content, fragments, Optional.of(source.sourceFileName()));
    }

    /** Uses object identity so equal literal values still keep their own fragments. */
    private TreeNode projectNode(
            AstNode node,
            Map<AstNode, Fragment> fragmentsByNode,
            List<Fragment> fragments,
            TraceRelationBuilder relations) {
        Fragment fragment = Objects.requireNonNull(fragmentsByNode.get(node), "AST node was not observed");
        fragments.add(fragment);
        List<TreeNode> children = new ArrayList<>();
        for (AstNode child : children(node)) {
            TreeNode childTree = projectNode(child, fragmentsByNode, fragments, relations);
            children.add(childTree);
            relations.add(RelationType.CONTAINS, fragment.id(), childTree.fragmentId());
        }
        return new TreeNode(fragment.id(), label(node), children);
    }

    /** Visits only owned AST children, never declaration symbols referenced by a use or call. */
    private List<? extends AstNode> children(AstNode node) {
        return switch (node) {
            case ClassNode root -> {
                List<AstNode> children = new ArrayList<>(root.classDeclarations());
                children.addAll(root.subroutines());
                yield children;
            }
            case SubroutineNode subroutine -> {
                List<AstNode> children = new ArrayList<>(subroutine.parameters());
                children.addAll(subroutine.localDeclarations());
                children.add(subroutine.body());
                yield children;
            }
            case StatementBlockNode block -> block.statements();
            case LetStatementNode assignment -> List.of(assignment.target(), assignment.assignedExpression());
            case IfStatementNode conditional -> {
                List<AstNode> children = new ArrayList<>(List.of(conditional.condition(), conditional.thenBlock()));
                conditional.elseBlock().ifPresent(children::add);
                yield children;
            }
            case WhileStatementNode loop -> List.of(loop.condition(), loop.body());
            case DoStatementNode discarded -> List.of(discarded.call());
            case ReturnStatementNode returned ->
                returned.returnExpression().stream().toList();
            case AssignmentTargetNode target -> target.arrayIndex().stream().toList();
            case BinaryExpressionNode binary -> List.of(binary.left(), binary.operator(), binary.right());
            case UnaryExpressionNode unary -> List.of(unary.operator(), unary.operand());
            case ArrayAccessNode array -> List.of(array.indexExpression());
            case SubroutineCallNode call -> {
                List<AstNode> children = new ArrayList<>();
                call.receiver().ifPresent(children::add);
                children.addAll(call.arguments());
                yield children;
            }
            case VariableDeclarationNode ignored -> List.of();
            case VariableReferenceNode ignored -> List.of();
            case OperatorNode ignored -> List.of();
            case IntegerLiteralNode ignored -> List.of();
            case StringLiteralNode ignored -> List.of();
            case KeywordConstantNode ignored -> List.of();
        };
    }

    /** Shows each node's meaning without exposing compiler implementation class names. */
    private String label(AstNode node) {
        return switch (node) {
            case ClassNode root -> "Class " + root.name();
            case SubroutineNode subroutine ->
                subroutine.subroutineSymbol().kind()
                        + " "
                        + subroutine.subroutineSymbol().qualifiedName();
            case VariableDeclarationNode declaration ->
                declaration.variableSymbol().kind()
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
            case OperatorNode operator -> "Operator " + operator.operator();
            case IntegerLiteralNode literal -> "Integer " + literal.literalValue();
            case StringLiteralNode literal -> "String \"" + literal.literalValue() + "\"";
            case KeywordConstantNode keyword -> "Keyword " + keyword.constant();
        };
    }
}
