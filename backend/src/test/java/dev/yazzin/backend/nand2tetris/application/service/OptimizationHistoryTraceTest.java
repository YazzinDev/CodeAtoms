package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.OptimizationStep;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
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
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument fixture = JackSourceTestFactory.optimizationProgram("optimization-history", "First.jack");
        SourceDocument first = new SourceDocument("Submitted.jack", fixture.sourceCode());
        SourceDocument second = JackSourceTestFactory.optimizationProgram("optimization-history", "Second.jack");
        SourceDocument unchanged = JackSourceTestFactory.optimizationProgram("optimization-history", "Unchanged.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(
                        List.of(first, second, unchanged),
                        EnumSet.allOf(OptimizationRule.class),
                        new ClasspathVmHackMappingSource().loadMappings());
        CompilationTrace trace = outcome.trace();
        List<OptimizationStep> steps = trace.optimizationSteps();

        // Assert
        assertThat(steps)
                .extracting(OptimizationStep::rule)
                .containsExactly(
                        "CONSTANT_PROPAGATION",
                        "DEAD_ASSIGNMENT_ELIMINATION",
                        "UNUSED_VARIABLE_ELIMINATION",
                        "CONSTANT_FOLDING");
        assertThat(steps)
                .extracting(OptimizationStep::sourceFile)
                .containsExactly("Submitted.jack", "Submitted.jack", "Submitted.jack", "Second.jack");
        OptimizationStep firstStep = steps.get(0);
        OptimizationStep removal = steps.get(1);
        OptimizationStep declarationRemoval = steps.get(2);
        OptimizationStep secondModule = steps.getLast();
        assertThat(firstStep.beforeRepresentationIds())
                .containsExactly(new RepresentationId("JACK_0"), new RepresentationId("AST_0"));
        assertThat(firstStep.afterRepresentationIds()).isEqualTo(removal.beforeRepresentationIds());
        assertThat(removal.afterRepresentationIds()).isEqualTo(declarationRemoval.beforeRepresentationIds());
        assertThat(secondModule.beforeRepresentationIds())
                .containsExactly(new RepresentationId("JACK_1"), new RepresentationId("AST_1"));
        assertThat(steps).allSatisfy(step -> assertThat(step.explanation()).isNotBlank());

        // Unchanged modules use their original AST, even beside optimized modules.
        List<Representation> unchangedRepresentations = trace.representations().stream()
                .filter(representation -> representation.sources().equals(List.of("Unchanged.jack")))
                .toList();
        assertThat(unchangedRepresentations)
                .extracting(Representation::displayName)
                .containsExactly("Jack", "AST", "VM");
        Representation unchangedAst = unchangedRepresentations.get(1);
        Representation unchangedVm = unchangedRepresentations.get(2);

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
                .filteredOn(relation -> relation.id().equals(removal.changeRelationId()))
                .singleElement()
                .satisfies(relation -> {
                    assertThat(relation.type()).isEqualTo(RelationType.OPTIMIZED_TO);
                    assertThat(relation.sources()).hasSize(1);
                    assertThat(relation.targets()).isEmpty();
                });
        assertThat(trace.relations())
                .filteredOn(relation -> relation.id().equals(firstStep.changeRelationId()))
                .singleElement()
                .satisfies(relation -> assertThat(relation.targets()).hasSize(1));
    }
}
