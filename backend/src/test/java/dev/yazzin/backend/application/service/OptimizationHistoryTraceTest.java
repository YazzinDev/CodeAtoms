package dev.yazzin.backend.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.OptimizationStep;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Optimization history in compilation traces")
class OptimizationHistoryTraceTest {
    @Test
    @DisplayName("Optimization history links consecutive class states to their OPTIMIZED_TO relations")
    void exportsOrderedModuleHistories() {
        // Arrange
        SourceDocument fixture = JackSourceTestFactory.optimizationProgram("optimization-history", "First.jack");
        SourceDocument first = new SourceDocument("Submitted.jack", fixture.sourceCode());
        SourceDocument second = JackSourceTestFactory.optimizationProgram("optimization-history", "Second.jack");
        SourceDocument unchanged = JackSourceTestFactory.optimizationProgram("optimization-history", "Unchanged.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(first, second, unchanged), List.of(), EnumSet.allOf(OptimizationRule.class));
        CompilationTrace trace = outcome.trace();
        List<OptimizationStep> steps = trace.optimizationSteps();

        // Assert
        assertThat(steps)
                .extracting(OptimizationStep::rule)
                .containsExactly(
                        OptimizationRule.CONSTANT_PROPAGATION,
                        OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION,
                        OptimizationRule.CONSTANT_FOLDING);
        assertThat(steps)
                .extracting(OptimizationStep::sourceFile)
                .containsExactly("Submitted.jack", "Submitted.jack", "Second.jack");
        OptimizationStep firstStep = steps.get(0);
        OptimizationStep removal = steps.get(1);
        OptimizationStep secondModule = steps.get(2);
        assertThat(firstStep.beforeAst()).isEqualTo(new RepresentationId("AST_0"));
        assertThat(firstStep.beforeJack()).isEqualTo(new RepresentationId("JACK_0"));
        assertThat(firstStep.afterAst()).isEqualTo(removal.beforeAst());
        assertThat(firstStep.afterJack()).isEqualTo(removal.beforeJack());
        assertThat(secondModule.beforeAst()).isEqualTo(new RepresentationId("AST_1"));
        assertThat(secondModule.beforeJack()).isEqualTo(new RepresentationId("JACK_1"));
        assertThat(steps).allSatisfy(step -> assertThat(step.explanation()).isNotBlank());

        // Unchanged modules use their original AST, even beside optimized modules.
        List<Representation> unchangedRepresentations = trace.representations().stream()
                .filter(representation -> representation
                        .sourceFile()
                        .filter("Unchanged.jack"::equals)
                        .isPresent())
                .toList();
        assertThat(unchangedRepresentations)
                .extracting(Representation::stage)
                .containsExactly(JackCompilationStages.JACK, JackCompilationStages.AST, JackCompilationStages.VM);
        Representation unchangedAst = unchangedRepresentations.get(1);
        Representation unchangedVm = unchangedRepresentations.get(2);
        assertThat(unchangedVm.sequenceNumber()).isEqualTo(unchangedAst.sequenceNumber() + 1);
        assertThat(trace.relations()).anySatisfy(relation -> {
            assertThat(relation.type()).isEqualTo(RelationType.MAPS_TO);
            assertThat(relation.sources())
                    .anyMatch(id -> unchangedAst.fragments().stream()
                            .anyMatch(fragment -> fragment.id().equals(id)));
            assertThat(relation.targets())
                    .anyMatch(id -> unchangedVm.fragments().stream()
                            .anyMatch(fragment -> fragment.id().equals(id)));
        });
        assertThat(trace.relations())
                .filteredOn(relation -> relation.id().equals(removal.relationId()))
                .singleElement()
                .satisfies(relation -> {
                    assertThat(relation.type()).isEqualTo(RelationType.OPTIMIZED_TO);
                    assertThat(relation.sources()).hasSize(1);
                    assertThat(relation.targets()).isEmpty();
                });
        assertThat(trace.relations())
                .filteredOn(relation -> relation.id().equals(firstStep.relationId()))
                .singleElement()
                .satisfies(relation -> assertThat(relation.targets()).hasSize(1));
    }
}
