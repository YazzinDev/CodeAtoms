package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import static dev.yazzin.backend.assertions.CompilationObservationsAssert.assertThatObservations;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.JackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.IntegerLiteralNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.trace.OptimizedJackRepresentationProjectionService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Generated JACK fragments collected during rendering")
class OptimizedJackObservationTest {
    private final SourceDocument sourceDocument =
            new SourceDocument("Example.jack", "class Example { function int value() { return (0 + 0) / 0; } }");
    private final JackTextRenderingService jackTextRenderingService = new JackTextRenderingService();

    @Test
    @DisplayName("Rendering collects distinct literal mappings and the complete JACK hierarchy before trace projection")
    void collectsFragmentsAndMappingsDuringRendering() {
        // Arrange
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();
        ClassNode optimizedClassNode = compileOptimizedClass(compilationTraceObserver);

        // Act
        RenderedJackClass renderedJackClass =
                jackTextRenderingService.render(optimizedClassNode, compilationTraceObserver);
        CompilationObservations observations = compilationTraceObserver.assembleCompilationObservations();

        // Assert
        assertThat(observations.optimizedJackFragments()).hasSameSizeAs(renderedJackClass.nodeSpans());
        assertThat(observations.optimizedJackFragments())
                .allSatisfy(fragment -> assertThat(fragment.renderedJackClass()).isSameAs(renderedJackClass));
        List<OptimizedJackFragment> jackLiterals = observations.optimizedJackFragments().stream()
                .filter(fragment -> fragment.fragment().type() == JackFragmentType.INTEGER_CONSTANT)
                .toList();
        List<AstFragment> astLiterals = observations.optimizedAstFragments().stream()
                .filter(fragment -> fragment.node() instanceof IntegerLiteralNode)
                .toList();
        assertThat(jackLiterals).hasSize(2);
        assertThat(jackLiterals).extracting(OptimizedJackFragment::textSpan).doesNotHaveDuplicates();
        assertThat(jackLiterals)
                .extracting(fragment -> fragment.fragment().id())
                .doesNotHaveDuplicates();
        for (int literalIndex = 0; literalIndex < jackLiterals.size(); literalIndex++) {
            OptimizedJackFragment jackLiteral = jackLiterals.get(literalIndex);
            assertThat(jackLiteral.optimizedAstFragmentId())
                    .isEqualTo(astLiterals.get(literalIndex).fragment().id());
            assertThat(renderedJackClass
                            .text()
                            .substring(
                                    jackLiteral.textSpan().startOffset(),
                                    jackLiteral.textSpan().endOffset() + 1))
                    .isEqualTo("0");
            assertThatObservations(observations)
                    .hasRelation(
                            RelationType.MAPS_TO,
                            jackLiteral.optimizedAstFragmentId(),
                            jackLiteral.fragment().id())
                    .hasRelation(
                            RelationType.CONTAINS,
                            onlyFragment(observations, JackFragmentType.BINARY_EXPRESSION)
                                    .fragment()
                                    .id(),
                            jackLiteral.fragment().id());
        }
        assertParent(observations, JackFragmentType.CLASS, JackFragmentType.SUBROUTINE);
        assertParent(observations, JackFragmentType.SUBROUTINE, JackFragmentType.STATEMENT_BLOCK);
        assertParent(observations, JackFragmentType.STATEMENT_BLOCK, JackFragmentType.RETURN_STATEMENT);
        assertParent(observations, JackFragmentType.RETURN_STATEMENT, JackFragmentType.BINARY_EXPRESSION);
        assertParent(observations, JackFragmentType.BINARY_EXPRESSION, JackFragmentType.OPERATOR);
        assertThat(onlyFragment(observations, JackFragmentType.STATEMENT_BLOCK).textSpan())
                .isEqualTo(onlyFragment(observations, JackFragmentType.RETURN_STATEMENT)
                        .textSpan());
        assertRenderedHierarchyStaysInDocument(observations, renderedJackClass);
    }

    @Test
    @DisplayName(
            "Projection reuses only the fragments from its rendered document even when another render has equal text")
    void keepsRepeatedClassRendersSeparate() {
        // Arrange
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();
        ClassNode optimizedClassNode = compileOptimizedClass(compilationTraceObserver);
        RenderedJackClass firstRenderedClass =
                jackTextRenderingService.render(optimizedClassNode, compilationTraceObserver);
        CompilationObservations firstObservations = compilationTraceObserver.assembleCompilationObservations();
        RenderedJackClass secondRenderedClass =
                jackTextRenderingService.render(optimizedClassNode, compilationTraceObserver);
        CompilationObservations observations = compilationTraceObserver.assembleCompilationObservations();
        OptimizedJackRepresentationProjectionService projectionService =
                new OptimizedJackRepresentationProjectionService();

        // Act
        Representation firstRepresentation = projectionService.project(
                firstRenderedClass,
                sourceDocument,
                new RepresentationId("OPTIMIZED_JACK_0"),
                observations.optimizedJackFragments());
        Representation secondRepresentation = projectionService.project(
                secondRenderedClass,
                sourceDocument,
                new RepresentationId("OPTIMIZED_JACK_1"),
                observations.optimizedJackFragments());

        // Assert
        assertThat(firstRenderedClass).isEqualTo(secondRenderedClass).isNotSameAs(secondRenderedClass);
        assertThat(firstObservations.optimizedJackFragments()).hasSameSizeAs(firstRenderedClass.nodeSpans());
        assertThat(firstRepresentation.fragments())
                .containsExactlyElementsOf(firstObservations.optimizedJackFragments().stream()
                        .map(OptimizedJackFragment::fragment)
                        .toList());
        assertThat(secondRepresentation.fragments())
                .containsExactlyElementsOf(observations.optimizedJackFragments().stream()
                        .filter(fragment -> fragment.renderedJackClass() == secondRenderedClass)
                        .map(OptimizedJackFragment::fragment)
                        .toList())
                .doesNotContainAnyElementsOf(firstRepresentation.fragments());
        assertRenderedHierarchyStaysInDocument(observations, firstRenderedClass);
        assertRenderedHierarchyStaysInDocument(observations, secondRenderedClass);
    }

    /** Checks the expected direct parent instead of inferring hierarchy from overlapping text ranges. */
    private void assertParent(
            CompilationObservations observations, JackFragmentType parentType, JackFragmentType childType) {
        assertThatObservations(observations)
                .hasRelation(
                        RelationType.CONTAINS,
                        onlyFragment(observations, parentType).fragment().id(),
                        onlyFragment(observations, childType).fragment().id());
    }

    /** Selects a construct that occurs once in this fixture, such as its return statement or operator. */
    private OptimizedJackFragment onlyFragment(CompilationObservations observations, JackFragmentType fragmentType) {
        List<OptimizedJackFragment> matchingFragments = observations.optimizedJackFragments().stream()
                .filter(fragment -> fragment.fragment().type() == fragmentType)
                .toList();
        assertThat(matchingFragments).hasSize(1);
        return matchingFragments.getFirst();
    }

    /** Every rendered node except the class root has one parent from the same rendered document. */
    private void assertRenderedHierarchyStaysInDocument(
            CompilationObservations observations, RenderedJackClass renderedJackClass) {
        List<FragmentId> documentFragmentIds = observations.optimizedJackFragments().stream()
                .filter(fragment -> fragment.renderedJackClass() == renderedJackClass)
                .map(fragment -> fragment.fragment().id())
                .toList();
        List<Relation> containmentRelations = observations.relations().stream()
                .filter(relation -> relation.type() == RelationType.CONTAINS)
                .filter(relation -> relation.sources().stream().anyMatch(documentFragmentIds::contains))
                .toList();
        assertThat(containmentRelations)
                .hasSize(documentFragmentIds.size() - 1)
                .allSatisfy(relation -> assertThat(documentFragmentIds).containsAll(relation.targets()));
        assertThat(containmentRelations.stream()
                        .flatMap(relation -> relation.targets().stream())
                        .toList())
                .doesNotHaveDuplicates();
    }

    /** Runs JACK analysis and the optimization stage so rendering can map to collected OPTIMIZED_AST fragments. */
    private ClassNode compileOptimizedClass(CompilationTraceObserver compilationTraceObserver) {
        JackAstCompilationResult result =
                CompilerTestFactory.jackCompiler().compile(List.of(sourceDocument), compilationTraceObserver);
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        JackAstCompilationResult.Success checkedJackAst = (JackAstCompilationResult.Success) result;
        return new AstOptimizationService()
                .optimize(checkedJackAst.classes(), EnumSet.allOf(OptimizationRule.class), compilationTraceObserver)
                .finalClassNodes()
                .getFirst();
    }
}
