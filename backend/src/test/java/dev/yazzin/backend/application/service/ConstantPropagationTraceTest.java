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

@DisplayName("Tracing constant propagation")
class ConstantPropagationTraceTest {
    @Test
    @DisplayName("A local read maps to its replacement in the next AST and JACK state")
    void tracesLocalReadReplacement() {
        // Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("constant-propagation", "TraceExample.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class));
        CompilationTrace trace = outcome.trace();
        Representation originalAst = trace.representations().stream()
                .filter(representation -> JackCompilationStages.AST.equals(representation.stage()))
                .findFirst()
                .orElseThrow();
        Representation optimizedAst = trace.representations().stream()
                .filter(representation -> JackCompilationStages.OPTIMIZED_AST.equals(representation.stage()))
                .findFirst()
                .orElseThrow();
        Representation optimizedJack = trace.representations().stream()
                .filter(representation -> JackCompilationStages.OPTIMIZED_JACK.equals(representation.stage()))
                .findFirst()
                .orElseThrow();
        FragmentId originalRead = originalAst.fragments().stream()
                .filter(fragment -> fragment.type() == AstFragmentType.VARIABLE_REFERENCE_NODE)
                .findFirst()
                .orElseThrow()
                .id();

        // Assert
        assertThat(((TextContent) optimizedJack.content()).text()).contains("return 5;");
        assertThat(trace.relations())
                .filteredOn(relation -> relation.type() == RelationType.OPTIMIZED_TO
                        && relation.sources().contains(originalRead))
                .singleElement()
                .satisfies(relation -> {
                    assertThat(relation.sources()).containsExactly(originalRead);
                    assertThat(relation.targets()).hasSize(1);
                    assertThat(optimizedAst.fragments()).anySatisfy(fragment -> {
                        assertThat(fragment.id()).isIn(relation.targets());
                        assertThat(fragment.type()).isEqualTo(AstFragmentType.INTEGER_CONSTANT_NODE);
                    });
                });
    }
}
