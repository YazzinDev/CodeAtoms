package dev.yazzin.backend.nand2tetris.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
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

@DisplayName("Constant folding trace states")
class ConstantFoldingTraceTest {
    @Test
    @DisplayName("Nested constant expressions produce ordered states and final VM code")
    void recordsEachFoldAndUsesTheFinalAstForVm() {
        // Arrange
        SourceDocument source =
                JackSourceTestFactory.optimizationProgram("constant-folding/addition", "NestedAddition.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), EnumSet.allOf(OptimizationRule.class), List.of());
        CompilationTrace trace = outcome.trace();
        List<Representation> jackStates = trace.representations().stream()
                .filter(rep -> "Optimized Jack".equals(rep.displayName()))
                .toList();
        Representation vm = trace.representations().stream()
                .filter(rep -> "VM".equals(rep.displayName())
                        && rep.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack")))
                .findFirst()
                .orElseThrow();

        // Assert
        assertThat(jackStates).hasSize(2);
        assertThat(((TextContent) jackStates.getFirst().content()).text()).contains("return (5 + 4);");
        assertThat(((TextContent) jackStates.getLast().content()).text()).contains("return 9;");
        assertThat(((TextContent) vm.content()).text())
                .contains("push constant 9")
                .doesNotContain("add");
        List<Relation> changes = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .toList();
        assertThat(changes).hasSize(2);
        assertThat(trace.optimizationSteps()).hasSize(2);

        // The inner sum changes while the outer sum and its right operand persist.
        AstStepAssertions innerFold = new AstStepAssertions(trace, 0);
        TreeNode originalSum =
                innerFold.before("Function NestedAddition.value", "Statements", "Return", "Binary expression");
        TreeNode intermediateSum =
                innerFold.after("Function NestedAddition.value", "Statements", "Return", "Binary expression");
        TreeNode innerSum = originalSum.children().getFirst();
        TreeNode five = intermediateSum.children().getFirst();
        assertThat(innerSum.label()).isEqualTo("Binary expression");
        assertThat(five.label()).isEqualTo("Integer 5");
        innerFold.assertChange(OptimizationRule.CONSTANT_FOLDING, innerSum, five);
        innerFold.assertChangeTypes(AstFragmentType.BINARY_EXPRESSION_NODE, AstFragmentType.INTEGER_CONSTANT_NODE);
        innerSum.children().forEach(innerFold::assertNotRetained);
        innerFold.assertRetained(originalSum, intermediateSum);
        innerFold.assertRetained(
                "Function NestedAddition.value", "Statements", "Return", "Binary expression", "Integer 4");
        innerFold.assertRetained("Function NestedAddition.value", "Statements", "Return");

        // The next step replaces that same outer sum, including the newly folded five.
        AstStepAssertions outerFold = new AstStepAssertions(trace, 1);
        TreeNode nine = outerFold.after("Function NestedAddition.value", "Statements", "Return", "Integer 9");
        assertThat(outerFold.before("Function NestedAddition.value", "Statements", "Return", "Binary expression"))
                .isEqualTo(intermediateSum);
        outerFold.assertChange(OptimizationRule.CONSTANT_FOLDING, intermediateSum, nine);
        outerFold.assertChangeTypes(AstFragmentType.BINARY_EXPRESSION_NODE, AstFragmentType.INTEGER_CONSTANT_NODE);
        outerFold.assertRetained("Function NestedAddition.value", "Statements", "Return");
    }

    @Test
    @DisplayName("A comparison and boolean operation produce separate linked optimization states")
    void recordsBooleanFoldingAfterIntegerComparison() {
        // Arrange
        SourceDocument source =
                JackSourceTestFactory.optimizationProgram("constant-folding/comparison", "BooleanComparison.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), EnumSet.allOf(OptimizationRule.class), List.of());
        CompilationTrace trace = outcome.trace();
        List<Representation> jackStates = trace.representations().stream()
                .filter(representation -> "Optimized Jack".equals(representation.displayName()))
                .toList();

        // Assert
        assertThat(jackStates).hasSize(2);
        assertThat(((TextContent) jackStates.getFirst().content()).text()).contains("return (true & true);");
        assertThat(((TextContent) jackStates.getLast().content()).text()).contains("return true;");
        assertThat(trace.relations())
                .filteredOn(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .hasSize(2);
    }

    @Test
    @DisplayName("The minimum signed word has a unary replacement in AST, JACK and VM")
    void recordsMinimumWordReplacement() {
        // Arrange
        SourceDocument source =
                JackSourceTestFactory.optimizationProgram("constant-folding/overflow", "SignedOverflow.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), EnumSet.allOf(OptimizationRule.class), List.of());
        CompilationTrace trace = outcome.trace();
        Representation optimizedAst = trace.representations().stream()
                .filter(representation -> "Optimized AST".equals(representation.displayName()))
                .findFirst()
                .orElseThrow();
        Representation optimizedJack = trace.representations().stream()
                .filter(representation -> "Optimized Jack".equals(representation.displayName()))
                .findFirst()
                .orElseThrow();
        Representation vm = trace.representations().stream()
                .filter(representation -> "VM".equals(representation.displayName())
                        && representation.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack")))
                .findFirst()
                .orElseThrow();

        // Assert
        assertThat(((TextContent) optimizedJack.content()).text()).contains("return (~32767);");
        assertThat(((TextContent) vm.content()).text()).contains("push constant 32767\nnot\nreturn");
        List<Relation> changes = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .toList();
        assertThat(changes).hasSize(1);
        assertThat(optimizedAst.fragments())
                .filteredOn(fragment -> fragment.type() == AstFragmentType.UNARY_EXPRESSION_NODE)
                .extracting(Fragment::id)
                .containsExactlyElementsOf(changes.getFirst().targets());
    }
}
