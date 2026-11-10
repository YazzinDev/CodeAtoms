package dev.yazzin.backend.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.fragment.AstFragmentType;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.content.TextContent;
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
                new SourceDocument("Example.jack", "class Example { function int value() { return (2 + 3) + 4; } }");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class));
        CompilationTrace trace = outcome.trace();
        List<Representation> jackStates = trace.representations().stream()
                .filter(rep -> JackCompilationStages.OPTIMIZED_JACK.equals(rep.stage()))
                .toList();
        Representation vm = trace.representations().stream()
                .filter(rep -> JackCompilationStages.VM.equals(rep.stage())
                        && rep.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack")))
                .findFirst()
                .orElseThrow();

        // Assert
        assertThat(jackStates).extracting(Representation::sequenceNumber).containsExactly(2, 3);
        assertThat(((TextContent) jackStates.getFirst().content()).text()).contains("return (5 + 4);");
        assertThat(((TextContent) jackStates.getLast().content()).text()).contains("return 9;");
        assertThat(((TextContent) vm.content()).text())
                .contains("push constant 9")
                .doesNotContain("add");
        List<Relation> changes = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .toList();
        List<Representation> astStates = trace.representations().stream()
                .filter(rep -> JackCompilationStages.AST.equals(rep.stage())
                        || JackCompilationStages.OPTIMIZED_AST.equals(rep.stage()))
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
        // Arrange
        SourceDocument source = new SourceDocument(
                "Example.jack", "class Example { function boolean value() { return (2 < 3) & true; } }");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class));
        CompilationTrace trace = outcome.trace();
        List<Representation> jackStates = trace.representations().stream()
                .filter(representation -> JackCompilationStages.OPTIMIZED_JACK.equals(representation.stage()))
                .toList();

        // Assert
        assertThat(jackStates).extracting(Representation::sequenceNumber).containsExactly(2, 3);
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
                new SourceDocument("Example.jack", "class Example { function int value() { return 32767 + 1; } }");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class));
        CompilationTrace trace = outcome.trace();
        Representation optimizedAst = trace.representations().stream()
                .filter(representation -> JackCompilationStages.OPTIMIZED_AST.equals(representation.stage()))
                .findFirst()
                .orElseThrow();
        Representation optimizedJack = trace.representations().stream()
                .filter(representation -> JackCompilationStages.OPTIMIZED_JACK.equals(representation.stage()))
                .findFirst()
                .orElseThrow();
        Representation vm = trace.representations().stream()
                .filter(representation -> JackCompilationStages.VM.equals(representation.stage())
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
