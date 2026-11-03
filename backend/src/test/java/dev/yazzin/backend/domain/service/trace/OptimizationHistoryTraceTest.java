package dev.yazzin.backend.domain.service.trace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.domain.exception.trace.TraceValidationException;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.OptimizationStep;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.Stage;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Optimization history in compilation traces")
class OptimizationHistoryTraceTest {
    @Test
    @DisplayName("Validation rejects missing steps and duplicate source states")
    void rejectsIncompleteHistoryAndDuplicateStates() {
        SourceDocument source = JackSourceTestFactory.optimizationProgram("optimization-history", "First.jack");
        CompilationTrace trace = ((CompilationOutcome.Success) TraceProjectionTestFactory.service()
                        .compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class)))
                .trace();
        CompilationTrace missingSteps = new CompilationTrace(trace.representations(), trace.relations(), List.of());
        CompilationTrace missingHistory = new CompilationTrace(
                trace.representations(),
                trace.relations().stream()
                        .filter(relation -> relation.type() != RelationType.OPTIMIZED_TO)
                        .toList(),
                List.of());
        CompilationTrace truncated = new CompilationTrace(
                trace.representations(),
                trace.relations(),
                trace.optimizationSteps().subList(0, 1));
        var lastRelationId = trace.optimizationSteps().getLast().relationId();
        CompilationTrace truncatedWithoutRelation = new CompilationTrace(
                trace.representations(),
                trace.relations().stream()
                        .filter(relation -> !relation.id().equals(lastRelationId))
                        .toList(),
                trace.optimizationSteps().subList(0, 1));
        Representation original = trace.representations().stream()
                .filter(representation -> representation
                        .id()
                        .equals(trace.optimizationSteps().getFirst().afterJack()))
                .findFirst()
                .orElseThrow();
        List<Representation> representations = new ArrayList<>(trace.representations());
        representations.add(new Representation(
                new RepresentationId("DUPLICATE"),
                original.stage(),
                original.sequenceNumber(),
                original.content(),
                List.of(),
                original.sourceFile()));
        CompilationTrace duplicate =
                new CompilationTrace(representations, trace.relations(), trace.optimizationSteps());
        List<Representation> representationsWithUnreferencedState = new ArrayList<>(trace.representations());
        representationsWithUnreferencedState.add(new Representation(
                new RepresentationId("EARLIER"),
                original.stage(),
                1,
                original.content(),
                List.of(),
                original.sourceFile()));
        CompilationTrace unreferencedState = new CompilationTrace(
                representationsWithUnreferencedState, trace.relations(), trace.optimizationSteps());

        assertThat(catchThrowable(() -> new CompilationTraceValidationService().validate(missingSteps)))
                .isInstanceOf(TraceValidationException.class);
        assertThat(catchThrowable(() -> new CompilationTraceValidationService().validate(missingHistory)))
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("no optimization step");
        assertThat(catchThrowable(() -> new CompilationTraceValidationService().validate(truncated)))
                .isInstanceOf(TraceValidationException.class);
        assertThat(catchThrowable(() -> new CompilationTraceValidationService().validate(truncatedWithoutRelation)))
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("no optimization step");
        assertThat(catchThrowable(() -> new CompilationTraceValidationService().validate(duplicate)))
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("Duplicate source state");
        assertThat(catchThrowable(() -> new CompilationTraceValidationService().validate(unreferencedState)))
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("no optimization step");
    }

    @Test
    @DisplayName("Real optimization steps connect module states and transformation relations")
    void exportsOrderedModuleHistories() {
        //Arrange
        SourceDocument fixture = JackSourceTestFactory.optimizationProgram("optimization-history", "First.jack");
        SourceDocument first = new SourceDocument("Submitted.jack", fixture.sourceCode());
        SourceDocument second = JackSourceTestFactory.optimizationProgram("optimization-history", "Second.jack");
        SourceDocument unchanged = JackSourceTestFactory.optimizationProgram("optimization-history", "Unchanged.jack");

        //Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(List.of(first, second, unchanged), List.of(), EnumSet.allOf(OptimizationRule.class));
        CompilationTrace trace = outcome.trace();
        List<OptimizationStep> steps = trace.optimizationSteps();

        //Assert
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
                .containsExactly(Stage.JACK, Stage.AST, Stage.VM);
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

    @Test
    @DisplayName("Validation rejects a step whose relation belongs to another state")
    void rejectsForeignOptimizationRelation() {
        //Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("optimization-history", "First.jack");
        CompilationTrace trace = ((CompilationOutcome.Success) TraceProjectionTestFactory.service()
                        .compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class)))
                .trace();
        OptimizationStep first = trace.optimizationSteps().getFirst();
        Relation foreignRelation = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.OPTIMIZED_TO
                        && !relation.id().equals(first.relationId()))
                .findFirst()
                .orElseThrow();
        OptimizationStep invalid = new OptimizationStep(
                first.rule(),
                first.explanation(),
                first.sourceFile(),
                first.beforeAst(),
                first.beforeJack(),
                first.afterAst(),
                first.afterJack(),
                foreignRelation.id());
        CompilationTrace invalidTrace =
                new CompilationTrace(trace.representations(), trace.relations(), List.of(invalid));

        //Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        //Assert
        assertThat(failure).isInstanceOf(TraceValidationException.class);
    }
}
