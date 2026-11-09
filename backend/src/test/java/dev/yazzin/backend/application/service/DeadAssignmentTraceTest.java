package dev.yazzin.backend.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.fragment.AstFragmentType;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.content.TextContent;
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
        String sourceCode = JackSourceTestFactory.optimizationProgram("dead-assignment", "Example.jack")
                .sourceCode()
                .replace("return 0; // TEST_STATEMENTS", "let x = 5; return 1;");
        SourceDocument source = new SourceDocument("Example.jack", sourceCode);

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class));
        CompilationTrace trace = outcome.trace();
        Representation originalAst = trace.representations().stream()
                .filter(representation -> JackCompilationStages.AST.equals(representation.stage()))
                .findFirst()
                .orElseThrow();
        Representation optimizedJack = trace.representations().stream()
                .filter(representation -> JackCompilationStages.OPTIMIZED_JACK.equals(representation.stage()))
                .findFirst()
                .orElseThrow();
        FragmentId assignment = originalAst.fragments().stream()
                .filter(fragment -> fragment.type() == AstFragmentType.LET_STATEMENT_NODE)
                .findFirst()
                .orElseThrow()
                .id();

        // Assert
        assertThat(((TextContent) optimizedJack.content()).text())
                .doesNotContain("let x = 5;")
                .contains("return 1;");
        assertThat(trace.relations())
                .filteredOn(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .singleElement()
                .satisfies(relation -> {
                    assertThat(relation.sources()).containsExactly(assignment);
                    assertThat(relation.targets()).isEmpty();
                });
    }
}
