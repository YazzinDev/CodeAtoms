package dev.yazzin.backend.domain.service.trace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import dev.yazzin.backend.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.PreparedVmProgram;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmModule;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.Stage;
import dev.yazzin.backend.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeNode;
import dev.yazzin.backend.domain.observation.trace.CollectedCompilation;
import dev.yazzin.backend.domain.observation.trace.CompilationObservations;
import dev.yazzin.backend.domain.observation.trace.CompilationTraceObserver;
import dev.yazzin.backend.domain.service.jack.JackTextRenderingService;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Trace assembly with separate original and optimized AST inputs")
class CompilationTraceAssemblyServiceTest {
    private final JackCompiler jackCompiler =
            new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());

    @Test
    @DisplayName("Original AST keeps 2 + 3 while the supplied optimized AST and JACK contain 5")
    void projectsOriginalAndOptimizedClassesSeparately() {
        //Arrange
        SourceDocument originalSource =
                new SourceDocument("Renamed.jack", "class Example { function int value() { return 2 + 3; } }");
        SourceDocument optimizedSource =
                new SourceDocument("Renamed.jack", "class Example { function int value() { return 5; } }");
        CompilationTraceObserver originalObserver = new CompilationTraceObserver();
        CompilationTraceObserver optimizedObserver = new CompilationTraceObserver();
        JackAstCompilationResult.Success originalAst = compileSource(originalSource, originalObserver);
        JackAstCompilationResult.Success optimizedAst = compileSource(optimizedSource, optimizedObserver);
        optimizedObserver.unchangedAstOptimizationObserved();
        AstOptimizationResult optimizationResult = new AstOptimizationResult(optimizedAst.classes());
        List<RenderedJackClass> renderedOptimizedJack =
                new JackTextRenderingService().renderClasses(optimizedAst.classes(), optimizedObserver);
        CompilationObservations originalCollected = originalObserver.collectedObservations();
        CompilationObservations optimizedCollected = optimizedObserver.collectedObservations();
        CompilationObservations compilationObservations = mock(CompilationObservations.class);
        when(compilationObservations.jackSourceFragments()).thenReturn(originalCollected.jackSourceFragments());
        when(compilationObservations.astFragments()).thenReturn(originalCollected.astFragments());
        when(compilationObservations.optimizedAstFragmentsFor(any()))
                .thenReturn(optimizedCollected.optimizedAstFragments());
        when(compilationObservations.optimizedJackFragments()).thenReturn(optimizedCollected.optimizedJackFragments());
        when(compilationObservations.relations()).thenReturn(originalCollected.relations());
        RenderedVmModule renderedVmModule = new RenderedVmModule(new VmModule("Example", List.of()), "");
        CollectedCompilation collectedCompilation = new CollectedCompilation(
                List.of(originalSource),
                originalAst,
                optimizationResult,
                renderedOptimizedJack,
                new PreparedVmProgram(List.of(renderedVmModule), false),
                new RenderedHackProgram(List.of(), "", false),
                new RenderedBinaryProgram(List.of(), ""),
                compilationObservations);
        VmRepresentationProjectionService vmProjection = mock(VmRepresentationProjectionService.class);
        HackRepresentationProjectionService hackProjection = mock(HackRepresentationProjectionService.class);
        BinaryRepresentationProjectionService binaryProjection = mock(BinaryRepresentationProjectionService.class);
        when(vmProjection.project(same(renderedVmModule), any(), any(), eq(3), same(compilationObservations)))
                .thenReturn(emptyTextRepresentation("VM_0", Stage.VM, 3));
        when(hackProjection.project(collectedCompilation, 4))
                .thenReturn(emptyTextRepresentation("HACK", Stage.HACK, 4));
        when(binaryProjection.project(collectedCompilation, 5))
                .thenReturn(emptyTextRepresentation("BINARY", Stage.BINARY, 5));
        CompilationTraceAssemblyService assembly = new CompilationTraceAssemblyService(
                new JackRepresentationProjectionService(),
                new AstRepresentationProjectionService(),
                new OptimizedJackRepresentationProjectionService(),
                vmProjection,
                hackProjection,
                binaryProjection);

        //Act
        CompilationTrace trace = assembly.assemble(collectedCompilation);

        //Assert
        assertThat(trace.representations())
                .extracting(Representation::stage)
                .containsExactly(
                        Stage.JACK,
                        Stage.AST,
                        Stage.OPTIMIZED_AST,
                        Stage.OPTIMIZED_JACK,
                        Stage.VM,
                        Stage.HACK,
                        Stage.BINARY);
        assertThat(trace.representations())
                .extracting(Representation::sequenceNumber)
                .containsExactly(0, 1, 2, 2, 3, 4, 5);
        Representation originalAstRepresentation = trace.representations().get(1);
        Representation optimizedAstRepresentation = trace.representations().get(2);
        assertThat(treeLabels(originalAstRepresentation))
                .contains("Binary expression", "Integer 2", "Integer 3")
                .doesNotContain("Integer 5");
        assertThat(treeLabels(optimizedAstRepresentation))
                .contains("Integer 5")
                .doesNotContain("Binary expression", "Integer 2", "Integer 3");
        assertThat(((TextContent) trace.representations().getFirst().content()).text())
                .isEqualTo(originalSource.sourceCode());
        assertThat(((TextContent) trace.representations().get(3).content()).text())
                .contains("return 5;")
                .doesNotContain("2 + 3");
        verify(vmProjection)
                .project(
                        same(renderedVmModule),
                        same(originalSource),
                        eq(new RepresentationId("VM_0")),
                        eq(3),
                        same(compilationObservations));
    }

    /** Parses each supplied source separately so the test has two different ASTs and fragment lists. */
    private JackAstCompilationResult.Success compileSource(
            SourceDocument sourceDocument, CompilationTraceObserver compilationObserver) {
        JackAstCompilationResult result = jackCompiler.compile(List.of(sourceDocument), compilationObserver);
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        return (JackAstCompilationResult.Success) result;
    }

    /** Supplies downstream projection results so the test can focus on the two AST representations. */
    private Representation emptyTextRepresentation(String representationId, Stage stage, int sequenceNumber) {
        return new Representation(
                new RepresentationId(representationId),
                stage,
                sequenceNumber,
                new TextContent("", List.of()),
                List.of(),
                Optional.empty());
    }

    /** Reads all labels so assertions can distinguish an addition from its calculated value. */
    private List<String> treeLabels(Representation representation) {
        return ((TreeContent) representation.content())
                .roots().stream().flatMap(this::nodeLabels).toList();
    }

    /** Includes the current node and its children in the label comparison. */
    private Stream<String> nodeLabels(TreeNode node) {
        return Stream.concat(Stream.of(node.label()), node.children().stream().flatMap(this::nodeLabels));
    }
}
