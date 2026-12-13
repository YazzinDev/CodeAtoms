package dev.yazzin.backend.nand2tetris.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeNode;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Trace for unreachable control flow elimination")
class UnreachableCodeTraceTest {
    @Test
    @DisplayName("Folding, retained branch and removed loop produce consecutive complete trace states")
    void tracesFoldedConditionAndControlFlowChanges() {
        // Arrange
        SourceDocument source =
                JackSourceTestFactory.optimizationProgram("unreachable-control-flow", "UnreachableBranches.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), EnumSet.allOf(OptimizationRule.class), List.of());
        CompilationTrace trace = outcome.trace();
        List<Representation> astStates = trace.representations().stream()
                .filter(representation -> "AST".equals(representation.displayName())
                        || "Optimized AST".equals(representation.displayName()))
                .toList();
        List<Representation> jackStates = trace.representations().stream()
                .filter(representation -> "Optimized Jack".equals(representation.displayName()))
                .toList();
        List<Relation> optimizations = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .toList();

        // Assert
        assertThat(optimizations).hasSize(10);
        assertThat(astStates).hasSize(11);
        assertThat(jackStates).hasSize(10);
        assertThat(((TextContent) jackStates.get(1).content()).text()).contains("if (true)");
        assertThat(((TextContent) jackStates.get(2).content()).text())
                .contains("let x = 7;", "let x = (x + 1);", "while (false)")
                .doesNotContain("if (", "let x = 9;");
        assertThat(((TextContent) jackStates.getLast().content()).text()).doesNotContain("while (");

        // The third change promotes both statements in their original order.
        AstStepAssertions branch = new AstStepAssertions(trace, 2);
        TreeNode conditional = branch.before("Function UnreachableBranches.value", "Statements", "If");
        List<TreeNode> thenStatements = conditional.children().get(1).children();
        TreeNode discarded = conditional.children().getLast().children().getFirst();
        List<TreeNode> promoted =
                branch.after("Function UnreachableBranches.value", "Statements").children();
        assertThat(thenStatements).extracting(TreeNode::label).containsExactly("Let", "Let");
        assertThat(promoted).extracting(TreeNode::label).containsExactly("Let", "Let", "While", "Return");
        branch.assertChange(
                OptimizationRule.UNREACHABLE_CODE_ELIMINATION, conditional, promoted.get(0), promoted.get(1));
        branch.assertChangeTypes(
                AstFragmentType.IF_STATEMENT_NODE,
                AstFragmentType.LET_STATEMENT_NODE,
                AstFragmentType.LET_STATEMENT_NODE);
        branch.assertRetained(thenStatements.get(0), promoted.get(0));
        branch.assertRetained(thenStatements.get(1), promoted.get(1));
        branch.assertNotRetained(discarded);
        assertThat(trace.optimizationSteps().get(2).changeRelationId())
                .isEqualTo(optimizations.get(2).id());
        assertThat(trace.optimizationSteps().get(2).beforeRepresentationIds().get(1))
                .isEqualTo(astStates.get(2).id());
        assertThat(trace.optimizationSteps().get(2).afterRepresentationIds().get(1))
                .isEqualTo(astStates.get(3).id());

        // The following step removes the loop without transferring its body to either retained assignment.
        AstStepAssertions loop = new AstStepAssertions(trace, 3);
        TreeNode removedLoop = loop.before("Function UnreachableBranches.value", "Statements", "While");
        loop.assertChange(OptimizationRule.UNREACHABLE_CODE_ELIMINATION, removedLoop);
        loop.assertChangeTypes(AstFragmentType.WHILE_STATEMENT_NODE);
        loop.assertNotRetained(removedLoop.children().getLast().children().getFirst());
        loop.assertRetained("Function UnreachableBranches.value", "Statements", "Return");
        assertThat(trace.optimizationSteps().get(3).changeRelationId())
                .isEqualTo(optimizations.get(3).id());

        Representation vm = trace.representations().stream()
                .filter(representation -> "VM".equals(representation.displayName())
                        && representation.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack")))
                .findFirst()
                .orElseThrow();

        assertThat(((TextContent) vm.content()).text()).doesNotContain("IF_TRUE", "WHILE_TEST");
    }
}
