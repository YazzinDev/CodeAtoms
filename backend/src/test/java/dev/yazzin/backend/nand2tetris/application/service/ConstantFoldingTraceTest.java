package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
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
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source =
                new SourceDocument("Example.jack", "class Example { function int value() { return (2 + 3) + 4; } }");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(
                        List.of(source),
                        EnumSet.allOf(OptimizationRule.class),
                        new ClasspathVmHackMappingSource().loadMappings());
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
        List<Representation> astStates = trace.representations().stream()
                .filter(rep -> "AST".equals(rep.displayName()) || "Optimized AST".equals(rep.displayName()))
                .toList();
        assertThat(changes).hasSize(2);
        for (int stepIndex = 0; stepIndex < changes.size(); stepIndex++) {
            assertThat(astStates.get(stepIndex).fragments())
                    .extracting(Fragment::id)
                    .containsAll(changes.get(stepIndex).sources());
            assertThat(astStates.get(stepIndex + 1).fragments())
                    .extracting(Fragment::id)
                    .containsAll(changes.get(stepIndex).targets());
        }
    }

    @Test
    @DisplayName("A comparison and boolean operation produce separate linked optimization states")
    void recordsBooleanFoldingAfterIntegerComparison() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = new SourceDocument(
                "Example.jack", "class Example { function boolean value() { return (2 < 3) & true; } }");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(
                        List.of(source),
                        EnumSet.allOf(OptimizationRule.class),
                        new ClasspathVmHackMappingSource().loadMappings());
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
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source =
                new SourceDocument("Example.jack", "class Example { function int value() { return 32767 + 1; } }");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(
                        List.of(source),
                        EnumSet.allOf(OptimizationRule.class),
                        new ClasspathVmHackMappingSource().loadMappings());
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
