package dev.yazzin.backend.domain.observation.trace;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.compiler.optimization.helper.AstRewriter;
import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationStep;
import dev.yazzin.backend.domain.model.compiler.optimization.AstRewrite.StatementReplacement;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.OptimizationStep;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.domain.service.trace.AstRepresentationProjectionService;
import dev.yazzin.backend.domain.service.trace.CompilationTraceValidationService;
import dev.yazzin.backend.domain.service.trace.JackRepresentationProjectionService;
import dev.yazzin.backend.domain.service.trace.OptimizedJackRepresentationProjectionService;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Tracing statement removals and retained branch statements")
class StatementOptimizationObservationTest {
    @Test
    @DisplayName("A removed loop and two retained statements have complete consecutive trace relations")
    void recordsRemovedLoopAndRetainedStatements() {
        // Arrange
        SourceDocument source = new SourceDocument("Example.jack", """
                class Example {
                    function void run() {
                        var int x, y;
                        while (false) { let x = 3; }
                        if (true) { let x = 1; let y = 2; } else { let x = 4; }
                        return;
                    }
                }
                """);
        CompilationTraceObserver observer = new CompilationTraceObserver();
        JackAstCompilationResult.Success checked = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), observer);
        ClassNode originalClassNode = checked.classes().getFirst();
        SubroutineNode originalSubroutine = originalClassNode.subroutines().getFirst();
        StatementBlockNode originalBody = originalSubroutine.body();
        WhileStatementNode removedLoop =
                (WhileStatementNode) originalBody.statements().getFirst();
        AstRewriter astRewriter = new AstRewriter();
        AstOptimizationStep removal = astRewriter
                .rewrite(
                        List.of(originalClassNode, originalSubroutine, originalBody, removedLoop),
                        OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
                        "Remove the unreachable loop.",
                        new StatementReplacement(removedLoop, List.of()))
                .orElseThrow();
        ClassNode afterRemoval = removal.optimizedClassNode();
        SubroutineNode nextSubroutine = afterRemoval.subroutines().getFirst();
        StatementBlockNode nextBody = nextSubroutine.body();
        IfStatementNode conditional = (IfStatementNode) nextBody.statements().getFirst();
        List<StatementNode> retainedStatements = conditional.thenBlock().statements();
        AstOptimizationStep retainedBranch = astRewriter
                .rewrite(
                        List.of(afterRemoval, nextSubroutine, nextBody, conditional),
                        OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
                        "Keep the selected branch.",
                        new StatementReplacement(conditional, retainedStatements))
                .orElseThrow();
        AstOptimizationResult result = new AstOptimizationResult(List.of(originalClassNode))
                .appendStep(removal)
                .appendStep(retainedBranch);

        // Act
        observer.astOptimizationsApplied(result);
        List<RenderedJackClass> renderedStates = new JackTextRenderingService()
                .renderClasses(List.of(afterRemoval, retainedBranch.optimizedClassNode()), observer);
        CompilationObservations observations = observer.assembleCompilationObservations();
        CompilationTrace trace = projectTrace(source, result, renderedStates, observations);
        new CompilationTraceValidationService().validate(trace);

        // Assert
        List<Relation> optimizations = observations.relations().stream()
                .filter(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .toList();
        assertThat(optimizations).hasSize(2);
        assertThat(optimizations.getFirst().sources())
                .containsExactly(fragmentId(observations.astFragments(), removedLoop));
        assertThat(optimizations.getFirst().targets()).isEmpty();
        List<AstFragment> firstStateFragments = observations.optimizedAstFragmentsFor(afterRemoval);
        List<AstFragment> finalStateFragments =
                observations.optimizedAstFragmentsFor(retainedBranch.optimizedClassNode());
        assertThat(optimizations.getLast().sources()).containsExactly(fragmentId(firstStateFragments, conditional));
        Set<FragmentId> retainedIds = Set.of(
                fragmentId(finalStateFragments, retainedStatements.getFirst()),
                fragmentId(finalStateFragments, retainedStatements.getLast()));
        assertThat(optimizations.getLast().targets()).containsExactlyInAnyOrderElementsOf(retainedIds);
        for (StatementNode retainedStatement : retainedStatements) {
            FragmentId sourceId = fragmentId(firstStateFragments, retainedStatement);
            FragmentId targetId = fragmentId(finalStateFragments, retainedStatement);
            assertThat(observations.relations()).anySatisfy(relation -> {
                assertThat(relation.type()).isEqualTo(RelationType.MAPS_TO);
                assertThat(relation.sources()).containsExactly(sourceId);
                assertThat(relation.targets()).containsExactly(targetId);
            });
        }
        assertThat(renderedStates.getLast().text())
                .contains("let x = 1;", "let y = 2;", "return;")
                .doesNotContain("while", "if", "let x = 4;");
    }

    @Test
    @DisplayName("A retained single statement is the only optimization target")
    void recordsOneRetainedStatement() {
        // Arrange
        SourceDocument source = new SourceDocument("Example.jack", """
                class Example {
                    function void run() {
                        var int x;
                        if (true) { let x = 1; }
                        return;
                    }
                }
                """);
        CompilationTraceObserver observer = new CompilationTraceObserver();
        JackAstCompilationResult.Success checked = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), observer);
        ClassNode originalClassNode = checked.classes().getFirst();
        SubroutineNode subroutine = originalClassNode.subroutines().getFirst();
        StatementBlockNode body = subroutine.body();
        IfStatementNode conditional = (IfStatementNode) body.statements().getFirst();
        StatementNode retainedStatement = conditional.thenBlock().statements().getFirst();
        AstOptimizationStep step = new AstRewriter()
                .rewrite(
                        List.of(originalClassNode, subroutine, body, conditional),
                        OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
                        "Keep the selected branch.",
                        new StatementReplacement(conditional, List.of(retainedStatement)))
                .orElseThrow();
        AstOptimizationResult result = new AstOptimizationResult(List.of(originalClassNode)).appendStep(step);

        // Act
        observer.astOptimizationsApplied(result);
        List<RenderedJackClass> renderedStates =
                new JackTextRenderingService().renderClasses(result.finalClassNodes(), observer);
        CompilationObservations observations = observer.assembleCompilationObservations();
        CompilationTrace trace = projectTrace(source, result, renderedStates, observations);
        new CompilationTraceValidationService().validate(trace);

        // Assert
        List<Relation> optimizations = observations.relations().stream()
                .filter(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .toList();
        assertThat(optimizations).hasSize(1);
        assertThat(optimizations.getFirst().sources())
                .containsExactly(fragmentId(observations.astFragments(), conditional));
        assertThat(optimizations.getFirst().targets())
                .containsExactly(fragmentId(
                        observations.optimizedAstFragmentsFor(step.optimizedClassNode()), retainedStatement));
    }

    /** Builds the observed source and state representations so the actual graph validator checks all relations. */
    private CompilationTrace projectTrace(
            SourceDocument source,
            AstOptimizationResult result,
            List<RenderedJackClass> renderedStates,
            CompilationObservations observations) {
        List<Representation> representations = new ArrayList<>();
        representations.add(new JackRepresentationProjectionService()
                .project(source, new RepresentationId("JACK"), observations.jackSourceFragments()));
        AstRepresentationProjectionService astProjection = new AstRepresentationProjectionService();
        representations.add(astProjection.project(
                result.originalClassNodes().getFirst(),
                source,
                new RepresentationId("AST"),
                JackCompilationStages.AST,
                "AST",
                1,
                observations.astFragments()));
        OptimizedJackRepresentationProjectionService jackProjection =
                new OptimizedJackRepresentationProjectionService();
        for (int index = 0; index < result.steps().size(); index++) {
            ClassNode state = result.steps().get(index).optimizedClassNode();
            int sequence = index + 2;
            representations.add(astProjection.project(
                    state,
                    source,
                    new RepresentationId("AST_" + index),
                    JackCompilationStages.OPTIMIZED_AST,
                    "Optimized AST",
                    sequence,
                    observations.optimizedAstFragmentsFor(state)));
            representations.add(jackProjection.project(
                    renderedStates.get(index),
                    source,
                    new RepresentationId("JACK_" + index),
                    sequence,
                    observations.optimizedJackFragments()));
        }
        List<OptimizationStep> steps = new ArrayList<>();
        for (int index = 0; index < result.steps().size(); index++) {
            AstOptimizationStep step = result.steps().get(index);
            int stateIndex = index;
            var relation = observations.optimizationRelations().stream()
                    .filter(observation -> observation.optimizationStep() == step)
                    .findFirst()
                    .orElseThrow();
            steps.add(new OptimizationStep(
                    step.rule(),
                    step.explanation(),
                    source.sourceFileName(),
                    List.of(
                            new RepresentationId(stateIndex == 0 ? "JACK" : "JACK_" + (stateIndex - 1)),
                            new RepresentationId(stateIndex == 0 ? "AST" : "AST_" + (stateIndex - 1))),
                    List.of(new RepresentationId("JACK_" + stateIndex), new RepresentationId("AST_" + stateIndex)),
                    relation.relationId()));
        }
        return new CompilationTrace(representations, observations.relations(), steps);
    }

    /** Resolves the exact AST occurrence so equal-looking statements cannot share a fragment. */
    private FragmentId fragmentId(List<AstFragment> fragments, AstNode node) {
        return fragments.stream()
                .filter(fragment -> fragment.node() == node)
                .findFirst()
                .orElseThrow()
                .fragment()
                .id();
    }
}
