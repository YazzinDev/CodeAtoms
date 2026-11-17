package dev.yazzin.backend.nand2tetris.domain.service.trace;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.PreparedVmProgram;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.CollectedCompilation;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.CompilationTraceObserver;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeNode;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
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
        assertThat(treeLabels(representation(trace, "AST")))
                .contains("Binary expression", "Integer 2", "Integer 3")
                .doesNotContain("Integer 5");
        assertThat(treeLabels(representation(trace, "Optimized AST")))
                .contains("Integer 5")
                .doesNotContain("Binary expression", "Integer 2", "Integer 3");
        assertThat(((TextContent) representation(trace, "Jack").content()).text())
                .isEqualTo(originalSource.sourceCode());
        assertThat(((TextContent) representation(trace, "Optimized Jack").content()).text())
                .contains("return 5;")
                .doesNotContain("2 + 3");
    }

    @Test
    @DisplayName("Assembly orders representations and preserves the submitted source filename")
    void preservesRepresentationOrderAndSourceOwnership() {
        // Arrange
        SourceDocument originalSource = foldingSource();
        CollectedCompilation compilation = collectFoldingCompilation(originalSource);
        CompilationTraceAssemblyService assembly = TraceProjectionTestFactory.assemblyService();

        // Act
        CompilationTrace trace = assembly.assemble(compilation);

        // Assert
        assertThat(trace.representations())
                .extracting(Representation::displayName)
                .containsExactly("Jack", "AST", "Optimized AST", "Optimized Jack", "VM", "Hack", "Binary");

        assertThat(representation(trace, "VM").sources()).contains("Renamed.jack");
        assertThat(representation(trace, "VM").id().value()).isEqualTo("VM_0");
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
        assertThat(((TextContent) representation(trace, "Jack").content()).syntax())
                .contains("jack");
        assertThat(((TextContent) representation(trace, "Optimized Jack").content()).syntax())
                .contains("jack");
        assertThat(((TextContent) representation(trace, "VM").content()).syntax())
                .contains("vm");
        assertThat(((TextContent) representation(trace, "Hack").content()).syntax())
                .contains("hack");
        assertThat(((TextContent) representation(trace, "Binary").content()).syntax())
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
                Optional.of(new RenderedHackProgram(List.of(), "", false)),
                Optional.of(new BinaryCompilationResult.Success(
                        new RenderedBinaryProgram(List.of(), "", Map.of(), Map.of()))),
                observer.assembleCompilationObservations());
    }

    /** Selects a representation by its display name for content checks. */
    private Representation representation(CompilationTrace trace, String displayName) {
        return trace.representations().stream()
                .filter(candidate -> displayName.equals(candidate.displayName()))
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
