package dev.yazzin.backend.nand2tetris.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Tracing dead assignment elimination")
class DeadAssignmentTraceTest {
    @Test
    @DisplayName("A removed assignment has an empty optimization target")
    void tracesRemovedAssignment() {
        // Arrange
        String sourceCode = JackSourceTestFactory.optimizationProgram("dead-assignment", "DeadAssignment.jack")
                .sourceCode()
                .replace("return 0; // TEST_STATEMENTS", "let x = 5; return 1;");
        SourceDocument source = new SourceDocument("DeadAssignment.jack", sourceCode);

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), EnumSet.of(OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION), List.of());
        CompilationTrace trace = outcome.trace();
        Representation optimizedJack = trace.representations().stream()
                .filter(representation -> "Optimized Jack".equals(representation.displayName()))
                .findFirst()
                .orElseThrow();

        // Assert
        assertThat(((TextContent) optimizedJack.content()).text())
                .doesNotContain("let x = 5;")
                .contains("return 1;");
        assertThat(trace.optimizationSteps()).hasSize(1);
        assertThat(trace.relations())
                .filteredOn(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .hasSize(1);
        AstStepAssertions removal = new AstStepAssertions(trace, 0);
        removal.assertChange(
                OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION,
                removal.before("Function DeadAssignment.run", "Statements", "Let"));
        removal.assertChangeTypes(AstFragmentType.LET_STATEMENT_NODE);
        removal.assertRetained("Function DeadAssignment.run", "Statements", "Return");
        removal.assertRetained("Function DeadAssignment.run", "Statements", "Return", "Integer 1");

        // Another function returns the same value and must keep a separate correspondence.
        removal.assertRetained("Function DeadAssignment.value", "Statements", "Return", "Integer 1");
    }
}
