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
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("CompilationTraceValidationService optimization history rules")
class CompilationTraceOptimizationHistoryValidationTest {
    @Test
    @DisplayName("Validation requires steps for optimization relations")
    void rejectsMissingSteps() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        CompilationTrace invalidTrace = new CompilationTrace(trace.representations(), trace.relations(), List.of());

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        // Assert
        assertThat(failure).isInstanceOf(TraceValidationException.class);
    }

    @Test
    @DisplayName("Validation requires history for optimized states")
    void rejectsMissingHistory() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        CompilationTrace invalidTrace = new CompilationTrace(
                trace.representations(),
                trace.relations().stream()
                        .filter(relation -> relation.type() != RelationType.OPTIMIZED_TO)
                        .toList(),
                List.of());

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        // Assert
        assertThat(failure).isInstanceOf(TraceValidationException.class).hasMessageContaining("no optimization step");
    }

    @Test
    @DisplayName("Validation requires metadata for every optimization relation")
    void rejectsTruncatedSteps() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        CompilationTrace invalidTrace = new CompilationTrace(
                trace.representations(),
                trace.relations(),
                trace.optimizationSteps().subList(0, 1));

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        // Assert
        assertThat(failure).isInstanceOf(TraceValidationException.class);
    }

    @Test
    @DisplayName("Trace validation rejects a final optimized state without its optimizationSteps entry")
    void rejectsOrphanFinalState() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        RelationId lastRelationId = trace.optimizationSteps().getLast().relationId();
        CompilationTrace invalidTrace = new CompilationTrace(
                trace.representations(),
                trace.relations().stream()
                        .filter(relation -> !relation.id().equals(lastRelationId))
                        .toList(),
                trace.optimizationSteps().subList(0, 1));

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        // Assert
        assertThat(failure).isInstanceOf(TraceValidationException.class).hasMessageContaining("no optimization step");
    }

    @Test
    @DisplayName("Validation rejects duplicate source states")
    void rejectsDuplicateSourceState() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        Representation state = firstOptimizedJackState(trace);
        CompilationTrace invalidTrace = withAdditionalState(trace, state.sequenceNumber());

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        // Assert
        assertThat(failure).isInstanceOf(TraceValidationException.class).hasMessageContaining("Duplicate source state");
    }

    @Test
    @DisplayName("Validation rejects an earlier state outside the history")
    void rejectsUnreferencedEarlierState() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        CompilationTrace invalidTrace = withAdditionalState(trace, 1);

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        // Assert
        assertThat(failure).isInstanceOf(TraceValidationException.class).hasMessageContaining("no optimization step");
    }

    @Test
    @DisplayName("Validation rejects a step whose relation belongs to another state")
    void rejectsForeignOptimizationRelation() {
        // Arrange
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

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        // Assert
        assertThat(failure).isInstanceOf(TraceValidationException.class);
    }
    /** Compiles the history fixture independently for each validation scenario. */
    private CompilationTrace compileOptimizationHistory() {
        SourceDocument source = JackSourceTestFactory.optimizationProgram("optimization-history", "First.jack");
        CompilationOutcome outcome = TraceProjectionTestFactory.service()
                .compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class));
        assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
        return ((CompilationOutcome.Success) outcome).trace();
    }

    /** Finds the source state referenced by the first history event. */
    private Representation firstOptimizedJackState(CompilationTrace trace) {
        RepresentationId stateId = trace.optimizationSteps().getFirst().afterJack();
        return trace.representations().stream()
                .filter(representation -> representation.id().equals(stateId))
                .findFirst()
                .orElseThrow();
    }

    /** Adds an unreferenced JACK state at the given sequence for duplicate and orphan scenarios. */
    private CompilationTrace withAdditionalState(CompilationTrace trace, int sequenceNumber) {
        Representation state = firstOptimizedJackState(trace);
        Representation additionalState = new Representation(
                new RepresentationId("unreferenced-state"),
                state.stage(),
                state.displayName(),
                sequenceNumber,
                state.content(),
                List.of(),
                state.sources());
        List<Representation> representations = new ArrayList<>(trace.representations());
        representations.add(additionalState);
        return new CompilationTrace(representations, trace.relations(), trace.optimizationSteps());
    }
}
