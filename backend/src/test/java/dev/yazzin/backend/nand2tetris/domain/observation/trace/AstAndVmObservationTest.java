package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import static dev.yazzin.backend.assertions.CompilationObservationsAssert.assertThatObservations;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ReturnStatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.SubroutineNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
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
            JackSourceTestFactory.optimizationProgram("observation-hierarchy", "RepeatedExpressions.jack");

    @Test
    @DisplayName("JACK compilation records direct containment from the class through its return expressions")
    void collectsAstHierarchyDuringCompilation() {
        // Arrange
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();

        // Act
        JackAstCompilationResult compilationResult =
                CompilerTestFactory.jackCompiler().compile(List.of(sourceDocument), compilationTraceObserver);
        CompilationObservations astObservations = compilationTraceObserver.assembleCompilationObservations();

        // Assert
        assertThat(compilationResult).isInstanceOf(JackAstCompilationResult.Success.class);
        ClassNode originalClassNode =
                ((JackAstCompilationResult.Success) compilationResult).classes().getFirst();
        assertClassHierarchy(astObservations, originalClassNode);
        assertThat(astObservations.vmGroupFragmentsByModule()).isEmpty();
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
        CompilationObservations astObservations = compilationTraceObserver.assembleCompilationObservations();

        // Assert
        assertThat(finalClassNodes).containsExactly(originalClassNode);
        assertClassHierarchy(astObservations, originalClassNode);
        assertThat(astObservations.vmGroupFragmentsByModule()).isEmpty();
    }

    @ParameterizedTest(name = "VM block parents follow AST ancestry with optimization enabled: {0}")
    @ValueSource(booleans = {false, true})
    @DisplayName("Nested VM groups retain direct parents and AST mappings when they contain the same instructions")
    void collectsVmHierarchyWithAndWithoutOptimization(boolean enableOptimization) {
        // Arrange
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();
        JackAstCompilationResult.Success checkedJackAst = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(sourceDocument), compilationTraceObserver);
        CompilationObservations originalAstObservations = compilationTraceObserver.assembleCompilationObservations();

        // Act
        List<ClassNode> generatedClassNodes = checkedJackAst.classes();
        if (enableOptimization) {
            generatedClassNodes = new AstOptimizationService()
                    .optimize(generatedClassNodes, EnumSet.allOf(OptimizationRule.class), compilationTraceObserver)
                    .finalClassNodes();
        }
        List<VmModule> generatedModules = new VmCompiler().compile(generatedClassNodes, compilationTraceObserver);
        for (VmModule generatedModule : generatedModules) {
            new VmTextRenderingService().render(generatedModule, compilationTraceObserver);
        }
        CompilationObservations observations = compilationTraceObserver.assembleCompilationObservations();
        CompilationObservations repeatedSnapshot = compilationTraceObserver.assembleCompilationObservations();

        // Assert
        ClassNode generatedClassNode = generatedClassNodes.getFirst();
        List<AstFragment> generatedAstFragments = observations.astFragments();
        FragmentId moduleGroupId = vmGroupIdForAstNode(observations, generatedClassNode);
        for (int subroutineIndex = 0;
                subroutineIndex < generatedClassNode.subroutines().size();
                subroutineIndex++) {
            SubroutineNode subroutine = generatedClassNode.subroutines().get(subroutineIndex);
            ReturnStatementNode returned =
                    (ReturnStatementNode) subroutine.body().statements().getFirst();
            AstNode expression = returned.returnExpression().orElseThrow();
            FragmentId subroutineBlock = vmGroupIdForAstNode(observations, subroutine);
            FragmentId bodyBlock = vmGroupIdForAstNode(observations, subroutine.body());
            FragmentId returnBlock = vmGroupIdForAstNode(observations, returned);
            FragmentId expressionBlock = vmGroupIdForAstNode(observations, expression);
            assertThatObservations(observations)
                    .hasRelation(
                            RelationType.MAPS_TO, astFragmentId(generatedAstFragments, subroutine), subroutineBlock)
                    .hasRelation(RelationType.CONTAINS, moduleGroupId, subroutineBlock)
                    .hasRelation(RelationType.MAPS_TO, astFragmentId(generatedAstFragments, returned), returnBlock)
                    .hasRelation(RelationType.CONTAINS, subroutineBlock, bodyBlock)
                    .hasRelation(RelationType.CONTAINS, bodyBlock, returnBlock)
                    .hasRelation(RelationType.CONTAINS, returnBlock, expressionBlock);
            int functionInstructionIndex = subroutineIndex * 5;
            assertInstructionParent(observations, functionInstructionIndex, subroutineBlock);
            assertInstructionParent(observations, functionInstructionIndex + 1, expressionBlock);
            assertInstructionParent(observations, functionInstructionIndex + 4, returnBlock);
        }
        assertThat(repeatedSnapshot).isEqualTo(observations);
        assertThat(observations.relations())
                .extracting(relation -> relation.id())
                .doesNotHaveDuplicates();
        assertThat(originalAstObservations.vmGroupFragmentsByModule()).isEmpty();
    }

    @Test
    @DisplayName("Constructor setup instructions belong to the subroutine group without direct AST mappings")
    void collectsConstructorSetupAsContext() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Object.jack",
                "class Object { field int value; constructor Object new() { let value = 1; return this; } }");
        CompilationTraceObserver observer = new CompilationTraceObserver();
        JackAstCompilationResult.Success checkedAst = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), observer);

        // Act
        VmModule module =
                new VmCompiler().compile(checkedAst.classes(), observer).getFirst();
        new VmTextRenderingService().render(module, observer);
        CompilationObservations observations = observer.assembleCompilationObservations();

        // Assert
        FragmentId subroutineGroup = vmGroupIdForAstNode(
                observations, checkedAst.classes().getFirst().subroutines().getFirst());
        for (int instructionIndex = 0; instructionIndex < 4; instructionIndex++) {
            FragmentId instructionId = observations
                    .vmInstructions()
                    .get(instructionIndex)
                    .fragment()
                    .id();
            assertInstructionParent(observations, instructionIndex, subroutineGroup);
            assertThat(observations.relations())
                    .noneMatch(relation -> relation.type() == RelationType.MAPS_TO
                            && relation.targets().contains(instructionId));
        }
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

    /** Returns the ID of the VM group directly mapped from this exact AST occurrence. */
    private FragmentId vmGroupIdForAstNode(CompilationObservations observations, AstNode sourceAstNode) {
        // Resolve the source AST fragment and collect the available VM group IDs.
        FragmentId sourceId = astFragmentId(observations.astFragments(), sourceAstNode);
        List<FragmentId> groupIds = observations.vmGroupFragmentsByModule().values().stream()
                .flatMap(List::stream)
                .map(Fragment::id)
                .toList();

        // Follow direct mappings from this AST occurrence to a VM group.
        return observations.relations().stream()
                .filter(relation -> relation.type() == RelationType.MAPS_TO
                        && relation.sources().contains(sourceId))
                .flatMap(relation -> relation.targets().stream())
                .filter(groupIds::contains)
                .findFirst()
                .orElseThrow();
    }

    /** Checks that the observed instruction has exactly the expected VM group as its direct parent. */
    private void assertInstructionParent(
            CompilationObservations observations, int instructionIndex, FragmentId expectedParent) {
        FragmentId instructionId =
                observations.vmInstructions().get(instructionIndex).fragment().id();
        assertThat(observations.relations().stream()
                        .filter(relation -> relation.type() == RelationType.CONTAINS
                                && relation.targets().contains(instructionId))
                        .flatMap(relation -> relation.sources().stream())
                        .toList())
                .containsExactly(expectedParent);
    }
}
