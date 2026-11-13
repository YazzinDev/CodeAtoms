package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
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
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("constant-propagation", "TraceExample.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(
                        List.of(source),
                        EnumSet.allOf(OptimizationRule.class),
                        new ClasspathVmHackMappingSource().loadMappings());
        CompilationTrace trace = outcome.trace();
        Representation originalAst = trace.representations().stream()
                .filter(representation -> "AST".equals(representation.displayName()))
                .findFirst()
                .orElseThrow();
        Representation optimizedAst = trace.representations().stream()
                .filter(representation -> "Optimized AST".equals(representation.displayName()))
                .findFirst()
                .orElseThrow();
        Representation optimizedJack = trace.representations().stream()
                .filter(representation -> "Optimized Jack".equals(representation.displayName()))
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
