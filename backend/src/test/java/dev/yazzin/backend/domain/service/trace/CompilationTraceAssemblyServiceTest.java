package dev.yazzin.backend.domain.service.trace;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.binary.BinaryCompilationResult;
import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.PreparedVmProgram;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmModule;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeNode;
import dev.yazzin.backend.domain.observation.trace.CollectedCompilation;
import dev.yazzin.backend.domain.observation.trace.CompilationTraceObserver;
import dev.yazzin.backend.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Trace assembly with separate original and optimized AST inputs")
class CompilationTraceAssemblyServiceTest {
    private final JackCompiler jackCompiler =
            new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());

    @Test
    @DisplayName("Original AST keeps 2 + 3 while the optimized AST and JACK contain 5")
    void projectsOriginalAndOptimizedClassesSeparately() {
        // Arrange
        SourceDocument originalSource = foldingSource();
        CollectedCompilation compilation = collectFoldingCompilation(originalSource);
        CompilationTraceAssemblyService assembly = TraceProjectionTestFactory.assemblyService();

        // Act
        CompilationTrace trace = assembly.assemble(compilation);

        // Assert
        assertThat(treeLabels(representation(trace, JackCompilationStages.AST)))
                .contains("Binary expression", "Integer 2", "Integer 3")
                .doesNotContain("Integer 5");
        assertThat(treeLabels(representation(trace, JackCompilationStages.OPTIMIZED_AST)))
                .contains("Integer 5")
                .doesNotContain("Binary expression", "Integer 2", "Integer 3");
        assertThat(((TextContent) representation(trace, JackCompilationStages.JACK)
                                .content())
                        .text())
                .isEqualTo(originalSource.sourceCode());
        assertThat(((TextContent) representation(trace, JackCompilationStages.OPTIMIZED_JACK)
                                .content())
                        .text())
                .contains("return 5;")
                .doesNotContain("2 + 3");
    }

    @Test
    @DisplayName("Assembly orders original and optimized stages and preserves the submitted source filename")
    void preservesStageOrderAndSourceOwnership() {
        // Arrange
        SourceDocument originalSource = foldingSource();
        CollectedCompilation compilation = collectFoldingCompilation(originalSource);
        CompilationTraceAssemblyService assembly = TraceProjectionTestFactory.assemblyService();

        // Act
        CompilationTrace trace = assembly.assemble(compilation);

        // Assert
        assertThat(trace.representations())
                .extracting(Representation::stage)
                .containsExactly(
                        JackCompilationStages.JACK,
                        JackCompilationStages.AST,
                        JackCompilationStages.OPTIMIZED_AST,
                        JackCompilationStages.OPTIMIZED_JACK,
                        JackCompilationStages.VM,
                        JackCompilationStages.HACK,
                        JackCompilationStages.BINARY);
        assertThat(trace.representations())
                .extracting(Representation::displayName)
                .containsExactly("Jack", "AST", "Optimized AST", "Optimized Jack", "VM", "Hack", "Binary");
        assertThat(trace.representations())
                .extracting(Representation::sequenceNumber)
                .containsExactly(0, 1, 2, 2, 3, 4, 5);
        assertThat(representation(trace, JackCompilationStages.VM).sources()).contains("Renamed.jack");
        assertThat(representation(trace, JackCompilationStages.VM).id().value()).isEqualTo("VM_0");
    }

    @Test
    @DisplayName("Text representations declare the syntax produced by each compilation stage")
    void assignsSyntaxToTextRepresentations() {
        // Arrange
        CollectedCompilation compilation = collectFoldingCompilation(foldingSource());
        CompilationTraceAssemblyService assembly = TraceProjectionTestFactory.assemblyService();

        // Act
        CompilationTrace trace = assembly.assemble(compilation);

        // Assert
        assertThat(((TextContent) representation(trace, JackCompilationStages.JACK)
                                .content())
                        .syntax())
                .contains("jack");
        assertThat(((TextContent) representation(trace, JackCompilationStages.OPTIMIZED_JACK)
                                .content())
                        .syntax())
                .contains("jack");
        assertThat(((TextContent)
                                representation(trace, JackCompilationStages.VM).content())
                        .syntax())
                .contains("vm");
        assertThat(((TextContent) representation(trace, JackCompilationStages.HACK)
                                .content())
                        .syntax())
                .contains("hack");
        assertThat(((TextContent) representation(trace, JackCompilationStages.BINARY)
                                .content())
                        .syntax())
                .isEmpty();
    }

    /** Supplies a class whose submitted filename differs from its declared name. */
    private SourceDocument foldingSource() {
        return new SourceDocument("Renamed.jack", "class Example { function int value() { return 2 + 3; } }");
    }

    /** Collects original and folded ASTs with empty downstream programs for projection checks. */
    private CollectedCompilation collectFoldingCompilation(SourceDocument originalSource) {
        CompilationTraceObserver observer = new CompilationTraceObserver();
        JackAstCompilationResult.Success originalAst = compileSource(originalSource, observer);
        AstOptimizationResult optimizationResult = new AstOptimizationService()
                .optimize(originalAst.classes(), EnumSet.allOf(OptimizationRule.class), observer);
        List<RenderedJackClass> renderedOptimizedJack =
                new JackTextRenderingService().renderClasses(optimizationResult.classNodesForJackRendering(), observer);
        RenderedVmModule renderedVmModule = new RenderedVmModule(new VmModule("Example", List.of()), "");
        return new CollectedCompilation(
                List.of(originalSource),
                originalAst,
                optimizationResult,
                renderedOptimizedJack,
                new PreparedVmProgram(List.of(renderedVmModule), false),
                new RenderedHackProgram(List.of(), "", false),
                new BinaryCompilationResult.Success(new RenderedBinaryProgram(List.of(), "")),
                observer.assembleCompilationObservations());
    }

    /** Selects the stage by its public identity so content checks do not depend on list positions. */
    private Representation representation(CompilationTrace trace, String stage) {
        return trace.representations().stream()
                .filter(candidate -> stage.equals(candidate.stage()))
                .findFirst()
                .orElseThrow();
    }

    /** Compiles the supplied source and records its original source and AST observations. */
    private JackAstCompilationResult.Success compileSource(
            SourceDocument sourceDocument, CompilationTraceObserver compilationObserver) {
        JackAstCompilationResult result = jackCompiler.compile(List.of(sourceDocument), compilationObserver);
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        return (JackAstCompilationResult.Success) result;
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
