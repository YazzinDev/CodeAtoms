package dev.yazzin.backend.domain.observation.trace;

import static dev.yazzin.backend.assertions.CompilationObservationsAssert.assertThatObservations;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.AstNode;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.ReturnStatementNode;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.SubroutineNode;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.VmModule;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("AST and VM relations collected before trace projection")
class AstAndVmObservationTest {
    private final SourceDocument sourceDocument =
            JackSourceTestFactory.optimizationProgram("observation-hierarchy", "Example.jack");

    @Test
    @DisplayName("JACK compilation records each class, subroutine, block, return and expression as direct AST children")
    void collectsAstHierarchyDuringCompilation() {
        // Arrange
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();

        // Act
        JackAstCompilationResult compilationResult =
                CompilerTestFactory.jackCompiler().compile(List.of(sourceDocument), compilationTraceObserver);
        CompilationObservations astObservations = compilationTraceObserver.collectedObservations();

        // Assert
        assertThat(compilationResult).isInstanceOf(JackAstCompilationResult.Success.class);
        ClassNode originalClassNode =
                ((JackAstCompilationResult.Success) compilationResult).classes().getFirst();
        assertClassHierarchy(astObservations, originalClassNode);
        assertThat(astObservations.vmBlocks()).isEmpty();
    }

    @Test
    @DisplayName("An optimization run that preserves division by zero retains the original AST hierarchy")
    void preservesAstHierarchyAfterUnchangedOptimization() {
        // Arrange
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();
        JackAstCompilationResult.Success checkedJackAst = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(sourceDocument), compilationTraceObserver);
        ClassNode originalClassNode = checkedJackAst.classes().getFirst();

        // Act
        List<ClassNode> finalClassNodes = new AstOptimizationService()
                .optimize(checkedJackAst.classes(), EnumSet.allOf(OptimizationRule.class), compilationTraceObserver)
                .finalClassNodes();
        CompilationObservations astObservations = compilationTraceObserver.collectedObservations();

        // Assert
        assertThat(finalClassNodes).containsExactly(originalClassNode);
        assertClassHierarchy(astObservations, originalClassNode);
        assertThat(astObservations.vmBlocks()).isEmpty();
    }

    @ParameterizedTest(name = "VM block parents follow AST ancestry with optimization enabled: {0}")
    @ValueSource(booleans = {false, true})
    @DisplayName("VM blocks with equal instruction ranges retain distinct parents and AST mappings")
    void collectsVmHierarchyForOriginalAndOptimizedAst(boolean optimizeAst) {
        // Arrange
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();
        JackAstCompilationResult.Success checkedJackAst = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(sourceDocument), compilationTraceObserver);
        CompilationObservations originalAstObservations = compilationTraceObserver.collectedObservations();

        // Act
        List<ClassNode> generatedClassNodes = checkedJackAst.classes();
        if (optimizeAst) {
            generatedClassNodes = new AstOptimizationService()
                    .optimize(generatedClassNodes, EnumSet.allOf(OptimizationRule.class), compilationTraceObserver)
                    .finalClassNodes();
        }
        List<VmModule> generatedModules = new VmCompiler().compile(generatedClassNodes, compilationTraceObserver);
        for (VmModule generatedModule : generatedModules) {
            new VmTextRenderingService().render(generatedModule, compilationTraceObserver);
        }
        CompilationObservations observations = compilationTraceObserver.collectedObservations();
        CompilationObservations repeatedSnapshot = compilationTraceObserver.collectedObservations();

        // Assert
        ClassNode generatedClassNode = generatedClassNodes.getFirst();
        List<AstFragment> generatedAstFragments = observations.astFragments();
        for (SubroutineNode subroutine : generatedClassNode.subroutines()) {
            ReturnStatementNode returned =
                    (ReturnStatementNode) subroutine.body().statements().getFirst();
            AstNode expression = returned.returnExpression().orElseThrow();
            VmBlock subroutineBlock = blockForNode(observations, subroutine);
            VmBlock bodyBlock = blockForNode(observations, subroutine.body());
            VmBlock returnBlock = blockForNode(observations, returned);
            VmBlock expressionBlock = blockForNode(observations, expression);
            assertThat(bodyBlock.instructions()).isEqualTo(returnBlock.instructions());
            assertThatObservations(observations)
                    .hasRelation(
                            RelationType.MAPS_TO,
                            astFragmentId(generatedAstFragments, generatedClassNode),
                            subroutineBlock.fragment().id())
                    .hasRelation(
                            RelationType.MAPS_TO,
                            astFragmentId(generatedAstFragments, returned),
                            returnBlock.fragment().id())
                    .hasRelation(
                            RelationType.CONTAINS,
                            subroutineBlock.fragment().id(),
                            bodyBlock.fragment().id())
                    .hasRelation(
                            RelationType.CONTAINS,
                            bodyBlock.fragment().id(),
                            returnBlock.fragment().id())
                    .hasRelation(
                            RelationType.CONTAINS,
                            returnBlock.fragment().id(),
                            expressionBlock.fragment().id());
            assertInstructionParent(observations, subroutineBlock.instructions().startIndex(), subroutineBlock);
            assertInstructionParent(observations, expressionBlock.instructions().startIndex(), expressionBlock);
            assertInstructionParent(observations, returnBlock.instructions().endIndexExclusive() - 1, returnBlock);
        }
        assertThat(repeatedSnapshot).isEqualTo(observations);
        assertThat(observations.relations())
                .extracting(relation -> relation.id())
                .doesNotHaveDuplicates();
        assertThat(originalAstObservations.vmBlocks()).isEmpty();
    }

    /** Checks both subroutines so equal expressions retain their own direct AST parents. */
    private void assertClassHierarchy(CompilationObservations observations, ClassNode originalClassNode) {
        for (SubroutineNode subroutine : originalClassNode.subroutines()) {
            ReturnStatementNode returned =
                    (ReturnStatementNode) subroutine.body().statements().getFirst();
            assertAstHierarchy(
                    observations,
                    observations.astFragments(),
                    originalClassNode,
                    subroutine,
                    returned,
                    returned.returnExpression().orElseThrow());
        }
    }

    /** Checks direct AST edges before either AST or VM representations are constructed. */
    private void assertAstHierarchy(
            CompilationObservations observations,
            List<AstFragment> astFragments,
            ClassNode sourceClassNode,
            SubroutineNode subroutine,
            ReturnStatementNode returned,
            AstNode expression) {
        assertThatObservations(observations)
                .hasRelation(
                        RelationType.CONTAINS,
                        astFragmentId(astFragments, sourceClassNode),
                        astFragmentId(astFragments, subroutine))
                .hasRelation(
                        RelationType.CONTAINS,
                        astFragmentId(astFragments, subroutine),
                        astFragmentId(astFragments, subroutine.body()))
                .hasRelation(
                        RelationType.CONTAINS,
                        astFragmentId(astFragments, subroutine.body()),
                        astFragmentId(astFragments, returned))
                .hasRelation(
                        RelationType.CONTAINS,
                        astFragmentId(astFragments, returned),
                        astFragmentId(astFragments, expression));
    }

    /** Matches the exact node object so equal expressions in different subroutines stay distinct. */
    private FragmentId astFragmentId(List<AstFragment> astFragments, AstNode sourceAstNode) {
        return astFragments.stream()
                .filter(fragment -> fragment.node() == sourceAstNode)
                .findFirst()
                .orElseThrow()
                .fragment()
                .id();
    }

    /** Selects a block by its recorded source node rather than its potentially shared instruction range. */
    private VmBlock blockForNode(CompilationObservations observations, AstNode sourceAstNode) {
        return observations.vmBlocks().stream()
                .filter(block -> block.sourceAstNode() == sourceAstNode)
                .findFirst()
                .orElseThrow();
    }

    /** Each instruction has one direct parent even when several enclosing blocks cover its index. */
    private void assertInstructionParent(
            CompilationObservations observations, int instructionIndex, VmBlock expectedParent) {
        FragmentId instructionId =
                observations.vmInstructions().get(instructionIndex).fragment().id();
        assertThat(observations.relations().stream()
                        .filter(relation -> relation.type() == RelationType.CONTAINS
                                && relation.targets().contains(instructionId))
                        .flatMap(relation -> relation.sources().stream())
                        .toList())
                .containsExactly(expectedParent.fragment().id());
    }
}
