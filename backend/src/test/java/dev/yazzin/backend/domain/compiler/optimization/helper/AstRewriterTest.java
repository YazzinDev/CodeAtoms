package dev.yazzin.backend.domain.compiler.optimization.helper;

import static dev.yazzin.backend.domain.compiler.optimization.helper.AstRewriteTestFactory.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.ast.types.Operator;
import dev.yazzin.backend.domain.model.compiler.optimization.AstNodeCorrespondence;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationStep;
import dev.yazzin.backend.domain.model.compiler.optimization.AstRewrite.ExpressionReplacement;
import dev.yazzin.backend.domain.model.compiler.optimization.AstRewrite.StatementReplacement;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.symbol.VariableSymbol;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.domain.service.jack.JackTextRenderingService;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Atomic AST rewriting and optimization history")
class AstRewriterTest {
    private final AstRewriter astRewriter = new AstRewriter();
    private final JackTextRenderingService jackRenderer = new JackTextRenderingService();

    @Test
    @DisplayName("Replacing one expression preserves equal-looking occurrences and the original snapshot")
    void replacesOnlySelectedOccurrence() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        List<StatementNode> originalStatements = calculationStatements(originalClassNode);
        LetStatementNode firstAssignment = (LetStatementNode) originalStatements.getFirst();
        LetStatementNode secondAssignment = (LetStatementNode) originalStatements.get(1);
        BinaryExpressionNode selectedExpression = (BinaryExpressionNode) firstAssignment.assignedExpression();
        IntegerLiteralNode replacement = new IntegerLiteralNode(5);
        String originalText = jackRenderer.render(originalClassNode).text();
        List<AstNode> nodePath = calculationPath(originalClassNode, firstAssignment, selectedExpression);

        //Act
        AstOptimizationStep step = replaceExpression(nodePath, replacement);
        List<StatementNode> optimizedStatements = calculationStatements(step.optimizedClassNode());

        //Assert
        assertThat(step.originalClassNode()).isSameAs(originalClassNode);
        assertThat(jackRenderer.render(originalClassNode).text()).isEqualTo(originalText);
        assertThat(selectedExpression)
                .isEqualTo(secondAssignment.assignedExpression())
                .isNotSameAs(secondAssignment.assignedExpression());
        assertThat(((LetStatementNode) optimizedStatements.getFirst()).assignedExpression())
                .isSameAs(replacement);
        assertThat(optimizedStatements.get(1)).isSameAs(secondAssignment);
        assertThat(step.optimizedClassNode().classDeclarations().getFirst())
                .isSameAs(originalClassNode.classDeclarations().getFirst());
        assertThat(step.optimizedClassNode().subroutines().getLast().subroutineSymbol())
                .isSameAs(originalClassNode.subroutines().getLast().subroutineSymbol());
        assertThat(step.optimizedClassNode().subroutines().getLast().localDeclarations())
                .zipSatisfy(
                        originalClassNode.subroutines().getLast().localDeclarations(),
                        (after, before) -> assertThat(after).isSameAs(before));
        assertCorrespondence(step, originalClassNode, step.optimizedClassNode());
        assertCorrespondence(step, firstAssignment, optimizedStatements.getFirst());
        assertCorrespondence(step, secondAssignment, secondAssignment);
        assertThat(step.nodeCorrespondences())
                .noneMatch(mapping -> mapping.originalNode() == selectedExpression
                        || mapping.originalNode() == selectedExpression.left()
                        || mapping.originalNode() == selectedExpression.right());
        assertThat(step.rewrite().originalNode()).isSameAs(selectedExpression);
        assertThat(step.rewrite().replacementNodes()).singleElement().isSameAs(replacement);
    }

    @Test
    @DisplayName("Replacing a conditional with its body retains statement order and descendant correspondences")
    void retainsSelectedBranch() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        List<StatementNode> originalStatements = calculationStatements(originalClassNode);
        IfStatementNode conditional = (IfStatementNode) originalStatements.get(2);
        List<StatementNode> retainedStatements = conditional.thenBlock().statements();
        List<StatementNode> replacementStatements = new ArrayList<>(retainedStatements);
        StatementReplacement rewrite = new StatementReplacement(conditional, replacementStatements);
        replacementStatements.clear();
        List<AstNode> nodePath = calculationPath(originalClassNode, conditional);

        //Act
        AstOptimizationStep step = astRewriter
                .rewrite(nodePath, OptimizationRule.UNREACHABLE_CODE_ELIMINATION, "Keep the selected branch.", rewrite)
                .orElseThrow();
        List<StatementNode> optimizedStatements = calculationStatements(step.optimizedClassNode());

        //Assert
        assertThat(optimizedStatements.subList(2, 4)).containsExactlyElementsOf(retainedStatements);
        assertThat(optimizedStatements.get(4)).isSameAs(originalStatements.get(3));
        assertThat(step.rewrite().replacementNodes()).hasSize(2);
        for (StatementNode retainedStatement : retainedStatements)
            assertCorrespondence(step, retainedStatement, retainedStatement);
        StatementNode discardedStatement =
                conditional.elseBlock().orElseThrow().statements().getFirst();
        assertThat(step.nodeCorrespondences()).noneMatch(mapping -> mapping.originalNode() == discardedStatement);
        assertThat(checkedClass(jackRenderer.render(step.optimizedClassNode()).text()))
                .isEqualTo(step.optimizedClassNode());
    }

    @Test
    @DisplayName("Removing a statement records empty replacement roots and leaves later statements intact")
    void recordsActualRemoval() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        List<StatementNode> originalStatements = calculationStatements(originalClassNode);
        WhileStatementNode removedLoop = (WhileStatementNode) originalStatements.get(3);
        StatementReplacement rewrite = new StatementReplacement(removedLoop, List.of());
        List<AstNode> nodePath = calculationPath(originalClassNode, removedLoop);

        //Act
        AstOptimizationStep step = astRewriter
                .rewrite(
                        nodePath,
                        OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
                        "Remove the unreachable loop.",
                        rewrite)
                .orElseThrow();

        //Assert
        assertThat(step.rewrite().replacementNodes()).isEmpty();
        assertThat(calculationStatements(step.optimizedClassNode()).get(3)).isSameAs(originalStatements.get(4));
        assertThat(calculationStatements(originalClassNode).get(3)).isSameAs(removedLoop);
        assertThat(step.nodeCorrespondences())
                .noneMatch(mapping ->
                        mapping.originalNode() == removedLoop || mapping.originalNode() == removedLoop.body());
    }

    @Test
    @DisplayName("A retained operand keeps its correspondence when its enclosing expression is replaced")
    void preservesRetainedOperand() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        LetStatementNode assignment =
                (LetStatementNode) calculationStatements(originalClassNode).getFirst();
        BinaryExpressionNode selectedExpression = (BinaryExpressionNode) assignment.assignedExpression();
        List<AstNode> nodePath = calculationPath(originalClassNode, assignment, selectedExpression);

        //Act
        AstOptimizationStep step = replaceExpression(nodePath, selectedExpression.left());

        //Assert
        assertCorrespondence(step, selectedExpression.left(), selectedExpression.left());
        assertThat(step.nodeCorrespondences())
                .noneMatch(mapping -> mapping.originalNode() == selectedExpression.right());
        assertThat(step.rewrite().originalNode()).isSameAs(selectedExpression);
        assertThat(step.rewrite().replacementNodes().getFirst()).isSameAs(selectedExpression.left());
    }

    @Test
    @DisplayName("Equal replacement trees produce no step even when their objects differ")
    void ignoresNoOpReplacement() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        LetStatementNode assignment =
                (LetStatementNode) calculationStatements(originalClassNode).getFirst();
        BinaryExpressionNode originalExpression = (BinaryExpressionNode) assignment.assignedExpression();
        BinaryExpressionNode equalExpression = new BinaryExpressionNode(
                new IntegerLiteralNode(2), new OperatorNode(Operator.ADD), new IntegerLiteralNode(3));
        List<AstNode> nodePath = calculationPath(originalClassNode, assignment, originalExpression);

        //Act
        Optional<AstOptimizationStep> step = astRewriter.rewrite(
                nodePath,
                OptimizationRule.CONSTANT_FOLDING,
                "An equal expression does not change the AST.",
                new ExpressionReplacement(originalExpression, equalExpression));

        //Assert
        assertThat(step).isEmpty();
        assertThat(assignment.assignedExpression()).isSameAs(originalExpression);
    }

    @Test
    @DisplayName("The path endpoint must be the selected node object even when another node has the same value")
    void rejectsDifferentPathEndpoint() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        LetStatementNode assignment =
                (LetStatementNode) calculationStatements(originalClassNode).getFirst();
        BinaryExpressionNode selectedExpression = (BinaryExpressionNode) assignment.assignedExpression();
        List<AstNode> nodePath =
                calculationPath(originalClassNode, assignment, selectedExpression, selectedExpression.left());
        ExpressionReplacement rewrite = new ExpressionReplacement(new IntegerLiteralNode(2), new IntegerLiteralNode(5));

        //Act
        //Assert
        assertThatThrownBy(() ->
                        astRewriter.rewrite(nodePath, OptimizationRule.CONSTANT_FOLDING, "Replace a literal.", rewrite))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("must end with the selected node object");
    }

    @Test
    @DisplayName("The supplied path must contain each direct parent between the class and the selected node")
    void rejectsDisconnectedPath() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        LetStatementNode assignment =
                (LetStatementNode) calculationStatements(originalClassNode).getFirst();
        ExpressionNode selectedExpression = assignment.assignedExpression();
        List<AstNode> nodePath = calculationPath(originalClassNode, selectedExpression);

        //Act
        //Assert
        assertThatThrownBy(() -> replaceExpression(nodePath, new IntegerLiteralNode(5)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("must be a direct child");
    }

    @Test
    @DisplayName("The supplied path starts at the class whose complete snapshot is rebuilt")
    void rejectsPathWithoutClassRoot() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        LetStatementNode assignment =
                (LetStatementNode) calculationStatements(originalClassNode).getFirst();
        List<AstNode> nodePath = List.of(assignment, assignment.assignedExpression());

        //Act
        //Assert
        assertThatThrownBy(() -> replaceExpression(nodePath, new IntegerLiteralNode(5)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("must start with a class");
    }

    @Test
    @DisplayName("History preserves earlier module snapshots and rejects steps from an outdated state")
    void preservesHistoryAndModuleOrder() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        ClassNode unchangedClassNode = new ClassNode("Unchanged", List.of(), List.of());
        List<ClassNode> submittedClasses = new ArrayList<>(List.of(unchangedClassNode, originalClassNode));
        AstOptimizationResult originalResult = new AstOptimizationResult(submittedClasses);
        submittedClasses.clear();
        LetStatementNode firstAssignment =
                (LetStatementNode) calculationStatements(originalClassNode).getFirst();
        List<AstNode> firstPath =
                calculationPath(originalClassNode, firstAssignment, firstAssignment.assignedExpression());
        AstOptimizationStep firstStep = replaceExpression(firstPath, new IntegerLiteralNode(5));
        LetStatementNode secondAssignment = (LetStatementNode)
                calculationStatements(firstStep.optimizedClassNode()).get(1);
        List<AstNode> secondPath = calculationPath(
                firstStep.optimizedClassNode(), secondAssignment, secondAssignment.assignedExpression());
        AstOptimizationStep secondStep = replaceExpression(secondPath, new IntegerLiteralNode(5));

        //Act
        AstOptimizationResult firstResult = originalResult.appendStep(firstStep);
        AstOptimizationResult finalResult = firstResult.appendStep(secondStep);

        //Assert
        assertThat(originalResult.steps()).isEmpty();
        assertThat(originalResult.optimizedClassNodes()).containsExactly(unchangedClassNode, originalClassNode);
        assertThat(firstResult.steps()).containsExactly(firstStep);
        assertThat(firstResult.optimizedClassNodes().getLast()).isSameAs(firstStep.optimizedClassNode());
        assertThat(finalResult.steps()).containsExactly(firstStep, secondStep);
        assertThat(finalResult.optimizedClassNodes())
                .containsExactly(unchangedClassNode, secondStep.optimizedClassNode());
        assertThat(finalResult.originalClassNodes()).containsExactly(unchangedClassNode, originalClassNode);
        assertThatThrownBy(() -> finalResult.steps().clear()).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> finalResult.optimizedClassNodes().clear())
                .isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> finalResult.appendStep(firstStep))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("current class AST");
    }

    @Test
    @DisplayName("Expression rewrites work in conditions, calls, array indexes, unary expressions and return values")
    void rewritesExpressionsThroughoutCheckedClass() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        List<List<AstNode>> selectedPaths = nodePaths(originalClassNode).stream()
                .filter(path -> path.getLast() instanceof ExpressionNode)
                .filter(path -> !(path.getLast() instanceof VariableReferenceNode))
                .filter(path -> !(path.getLast() instanceof SubroutineCallNode))
                .filter(path -> !(path.getLast() instanceof KeywordConstantNode))
                .toList();

        //Act
        List<AstOptimizationStep> steps = selectedPaths.stream()
                .map(path -> replaceExpression(path, new IntegerLiteralNode(42)))
                .toList();

        //Assert
        assertThat(steps).hasSizeGreaterThan(20);
        for (AstOptimizationStep step : steps) {
            ClassNode reparsedClassNode =
                    checkedClass(jackRenderer.render(step.optimizedClassNode()).text());
            assertThat(reparsedClassNode).isEqualTo(step.optimizedClassNode());
            assertThat(new VmCompiler().compile(List.of(step.optimizedClassNode()), CompilationObserver.NONE))
                    .hasSize(1);
        }
    }

    @Test
    @DisplayName("Rewriting an object receiver preserves the resolved call and its arguments")
    void rewritesCallReceiver() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        List<AstNode> callPath = nodePaths(originalClassNode).stream()
                .filter(path -> path.getLast() instanceof SubroutineCallNode call
                        && call.receiver().isPresent())
                .findFirst()
                .orElseThrow();
        SubroutineCallNode methodCall = (SubroutineCallNode) callPath.getLast();
        List<AstNode> receiverPath = new ArrayList<>(callPath);
        receiverPath.add(methodCall.receiver().orElseThrow());
        VariableSymbol otherReceiver = originalClassNode.subroutines().getLast().localDeclarations().stream()
                .map(VariableDeclarationNode::variableSymbol)
                .filter(symbol -> symbol.variableName().equals("other"))
                .findFirst()
                .orElseThrow();
        VariableReferenceNode replacement = new VariableReferenceNode(otherReceiver);

        //Act
        AstOptimizationStep step = replaceExpression(receiverPath, replacement);

        //Assert
        AstNodeCorrespondence callMapping = step.nodeCorrespondences().stream()
                .filter(mapping -> mapping.originalNode() == methodCall)
                .findFirst()
                .orElseThrow();
        SubroutineCallNode rewrittenCall = (SubroutineCallNode) callMapping.resultingNode();
        assertThat(rewrittenCall.targetSubroutine()).isSameAs(methodCall.targetSubroutine());
        assertThat(rewrittenCall.receiver()).containsSame(replacement);
        assertThat(checkedClass(jackRenderer.render(step.optimizedClassNode()).text()))
                .isEqualTo(step.optimizedClassNode());
    }

    @Test
    @DisplayName("A do statement requires a call expression after rewriting")
    void preservesTypedCallSlot() {
        //Arrange
        ClassNode originalClassNode = checkedExample();
        DoStatementNode discarded = calculationStatements(originalClassNode).stream()
                .filter(DoStatementNode.class::isInstance)
                .map(DoStatementNode.class::cast)
                .findFirst()
                .orElseThrow();
        List<AstNode> nodePath = calculationPath(originalClassNode, discarded, discarded.call());

        //Act
        //Assert
        assertThatThrownBy(() -> replaceExpression(nodePath, new IntegerLiteralNode(0)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("SubroutineCallNode");
    }

    /** Checks object identity on both sides so equal-looking nodes cannot hide incorrect provenance. */
    private void assertCorrespondence(AstOptimizationStep step, AstNode originalNode, AstNode resultingNode) {
        assertThat(step.nodeCorrespondences()).anySatisfy(mapping -> {
            assertThat(mapping.originalNode()).isSameAs(originalNode);
            assertThat(mapping.resultingNode()).isSameAs(resultingNode);
        });
    }
}
