package dev.yazzin.backend.shared.domain.service.trace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.exception.trace.TraceValidationException;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.OptimizationStep;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("CompilationTraceValidationService optimization history rules")
class CompilationTraceOptimizationHistoryValidationTest {
    @Test
    @DisplayName("Consecutive states can list their representations in a different order")
    void acceptsReorderedConsecutiveStates() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        OptimizationStep secondStep = trace.optimizationSteps().get(1);
        OptimizationStep reorderedStep = new OptimizationStep(
                secondStep.rule(),
                secondStep.explanation(),
                secondStep.sourceFile(),
                secondStep.beforeRepresentationIds().reversed(),
                secondStep.afterRepresentationIds(),
                secondStep.changeRelationId());
        List<OptimizationStep> steps = new ArrayList<>(trace.optimizationSteps());
        steps.set(1, reorderedStep);
        CompilationTrace reorderedTrace = new CompilationTrace(trace.representations(), trace.relations(), steps);

        // Act and assert
        assertThatCode(() -> new CompilationTraceValidationService().validate(reorderedTrace))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Optimization steps reject duplicate representation references on one side")
    void rejectsDuplicateRepresentationReferences() {
        // Arrange
        OptimizationStep step = compileOptimizationHistory().optimizationSteps().getFirst();
        RepresentationId repeatedId = step.beforeRepresentationIds().getFirst();

        // Act
        Throwable failure = catchThrowable(() -> new OptimizationStep(
                step.rule(),
                step.explanation(),
                step.sourceFile(),
                List.of(repeatedId, repeatedId),
                step.afterRepresentationIds(),
                step.changeRelationId()));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("distinct");
    }

    @Test
    @DisplayName("Validation accepts different numbers of representations with custom names")
    void acceptsProducerDefinedOptimizationViews() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        OptimizationStep firstStep = trace.optimizationSteps().getFirst();
        Representation vmRepresentation = trace.representations().stream()
                .filter(representation -> representation.displayName().equals("VM"))
                .findFirst()
                .orElseThrow();
        List<RepresentationId> beforeRepresentationIds = new ArrayList<>(firstStep.beforeRepresentationIds());
        beforeRepresentationIds.add(vmRepresentation.id());
        OptimizationStep genericStep = new OptimizationStep(
                firstStep.rule(),
                firstStep.explanation(),
                firstStep.sourceFile(),
                beforeRepresentationIds,
                List.of(firstStep.afterRepresentationIds().getLast()),
                firstStep.changeRelationId());
        List<Representation> customRepresentations = trace.representations().stream()
                .map(representation -> new Representation(
                        representation.id(),
                        "View " + representation.id().value(),
                        representation.content(),
                        representation.fragments(),
                        representation.sources()))
                .toList();
        List<Relation> relations = trace.relations().stream()
                .filter(relation -> relation.type() != RelationType.OPTIMIZED_TO
                        || relation.id().equals(firstStep.changeRelationId()))
                .toList();
        CompilationTrace genericTrace = new CompilationTrace(customRepresentations, relations, List.of(genericStep));

        // Act and assert
        assertThatCode(() -> new CompilationTraceValidationService().validate(genericTrace))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Validation requires steps for optimization relations")
    void rejectsMissingSteps() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        CompilationTrace invalidTrace = new CompilationTrace(trace.representations(), trace.relations(), List.of());

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        // Assert
        assertThat(failure)
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("Optimization relation has no step");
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
        assertThat(failure)
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("Optimization relation has no step");
    }

    @Test
    @DisplayName("Validation rejects a step whose relation belongs to another state")
    void rejectsForeignOptimizationRelation() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        OptimizationStep first = trace.optimizationSteps().getFirst();
        Relation foreignRelation = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.OPTIMIZED_TO
                        && !relation.id().equals(first.changeRelationId()))
                .findFirst()
                .orElseThrow();
        OptimizationStep invalid = new OptimizationStep(
                first.rule(),
                first.explanation(),
                first.sourceFile(),
                first.beforeRepresentationIds(),
                first.afterRepresentationIds(),
                foreignRelation.id());
        CompilationTrace invalidTrace =
                new CompilationTrace(trace.representations(), trace.relations(), List.of(invalid));

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalidTrace));

        // Assert
        assertThat(failure)
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("Optimization source belongs to another state");
    }

    @Test
    @DisplayName("The change target must belong to the next AST rather than a later one")
    void rejectsTargetFromLaterState() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        OptimizationStep first = trace.optimizationSteps().getFirst();
        RepresentationId laterAstId =
                trace.optimizationSteps().get(1).afterRepresentationIds().getLast();
        Representation laterAst = trace.representations().stream()
                .filter(view -> view.id().equals(laterAstId))
                .findFirst()
                .orElseThrow();

        // Only the target changes. The states and all other relation IDs remain valid.
        List<Relation> relations = trace.relations().stream()
                .map(relation -> relation.id().equals(first.changeRelationId())
                        ? new Relation(
                                relation.id(),
                                relation.type(),
                                relation.sources(),
                                Set.of(laterAst.fragments().getFirst().id()))
                        : relation)
                .toList();
        CompilationTrace invalid = new CompilationTrace(trace.representations(), relations, trace.optimizationSteps());

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalid));

        // Assert
        assertThat(failure)
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("Optimization target belongs to another state");
    }

    @Test
    @DisplayName("Two consecutive steps cannot share the same deletion relation")
    void rejectsReusedChangeRelation() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        List<OptimizationStep> steps = new ArrayList<>(trace.optimizationSteps());
        OptimizationStep deletion = steps.getLast();

        // A deletion has no targets, so both occurrences can share a valid state boundary.
        OptimizationStep duplicate = new OptimizationStep(
                deletion.rule(),
                deletion.explanation(),
                deletion.sourceFile(),
                deletion.beforeRepresentationIds(),
                deletion.beforeRepresentationIds(),
                deletion.changeRelationId());
        steps.add(steps.size() - 1, duplicate);
        CompilationTrace invalid = new CompilationTrace(trace.representations(), trace.relations(), steps);

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalid));

        // Assert
        assertThat(failure)
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("Optimization relation is reused");
    }

    @Test
    @DisplayName("A step must start with the entire previous state even when its AST endpoints are valid")
    void rejectsIncompleteStateBoundary() {
        // Arrange
        CompilationTrace trace = compileOptimizationHistory();
        List<OptimizationStep> steps = new ArrayList<>(trace.optimizationSteps());
        OptimizationStep first = steps.getFirst();
        OptimizationStep missingJackView = new OptimizationStep(
                first.rule(),
                first.explanation(),
                first.sourceFile(),
                first.beforeRepresentationIds(),
                List.of(first.afterRepresentationIds().getLast()),
                first.changeRelationId());
        steps.set(0, missingJackView);
        CompilationTrace invalid = new CompilationTrace(trace.representations(), trace.relations(), steps);

        // Act
        Throwable failure = catchThrowable(() -> new CompilationTraceValidationService().validate(invalid));

        // Assert
        assertThat(failure)
                .isInstanceOf(TraceValidationException.class)
                .hasMessageContaining("Optimization states are not consecutive");
    }

    /** Compiles the history fixture independently for each validation scenario. */
    private CompilationTrace compileOptimizationHistory() {
        SourceDocument source = JackSourceTestFactory.optimizationProgram("optimization-history", "First.jack");
        CompilationOutcome outcome = TraceProjectionTestFactory.service()
                .compile(List.of(source), EnumSet.allOf(OptimizationRule.class), List.of());
        assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
        return ((CompilationOutcome.Success) outcome).trace();
    }
}
