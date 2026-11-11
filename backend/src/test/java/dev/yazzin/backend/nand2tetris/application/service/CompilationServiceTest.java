package dev.yazzin.backend.nand2tetris.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.same;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import dev.yazzin.backend.nand2tetris.application.port.VmHackMappingSource;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationPhase;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.PreparedVmProgram;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmBootstrap;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmProgram;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.CollectedCompilation;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.trace.CompilationTraceAssemblyService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmBootstrapService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.shared.domain.exception.trace.TraceValidationException;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticCategory;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticLocation;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceContractFixtures;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;

@DisplayName("Compilation use case with controlled program compilation")
class CompilationServiceTest {
    private final JackCompilerService compilerService = mock(JackCompilerService.class);
    private final VmCompilerService vmCompiler = mock(VmCompilerService.class);
    private final AstOptimizationService astOptimizationService = mock(AstOptimizationService.class);
    private final JackTextRenderingService jackTextRenderingService = mock(JackTextRenderingService.class);
    private final CompilationTraceAssemblyService assembly = mock(CompilationTraceAssemblyService.class);
    private final CompilationTraceValidationService validation = mock(CompilationTraceValidationService.class);
    private final HackCompilerService hack = mock(HackCompilerService.class);
    private final VmHackMappingSource mappings = mock(VmHackMappingSource.class);
    private final VmProgram program = new VmProgram(List.of(), List.of());
    private final BinaryCompilerService binary = mock(BinaryCompilerService.class);
    private final RenderedBinaryProgram renderedBinaryProgram = new RenderedBinaryProgram(List.of(), "");
    private final CompilationService service = new CompilationService(
            compilerService,
            vmCompiler,
            astOptimizationService,
            jackTextRenderingService,
            mappings,
            hack,
            binary,
            assembly,
            validation);

    @BeforeEach
    void assemblyWithoutBootstrap() {
        when(binary.compile(any(), any())).thenReturn(new BinaryCompilationResult.Success(renderedBinaryProgram));
        when(astOptimizationService.optimize(any(), any(), any())).thenAnswer(invocation -> {
            List<ClassNode> checkedClassNodes = invocation.getArgument(0);
            return new AstOptimizationResult(checkedClassNodes);
        });
        when(vmCompiler.compile(any(), any())).thenReturn(new PreparedVmProgram(program.modules(), false));
        when(mappings.loadMappings()).thenReturn(List.of());
        when(hack.compile(any(), anyBoolean(), any(), any(), any()))
                .thenReturn(new RenderedHackProgram(List.of(), "", false));
    }

    @Test
    @DisplayName("CompilationService preserves source text and returns JACK diagnostics in parser order")
    void returnsSyntaxFailureBeforeAttemptingTraceCompletion() {
        // Arrange
        SourceDocument source = new SourceDocument("Broken.jack", "class Main {\r\n  @ return\r\n}");
        List<JackCompilationDiagnostic> diagnostics = List.of(
                new JackCompilationDiagnostic(
                        DiagnosticCode.LEXICAL_ERROR,
                        CompilationPhase.LEXING,
                        "Invalid character",
                        source.sourceFileName(),
                        Optional.of(new SourceSpan(16, 16)),
                        2,
                        3),
                new JackCompilationDiagnostic(
                        DiagnosticCode.SYNTAX_ERROR,
                        CompilationPhase.PARSING,
                        "Expected a declaration",
                        source.sourceFileName(),
                        Optional.of(new SourceSpan(18, 23)),
                        2,
                        5));
        when(compilerService.compile(eq(List.of(source)), any(CompilationObserver.class)))
                .thenReturn(new JackAstCompilationResult.Failure(diagnostics));

        // Act
        CompilationOutcome outcome = service.compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class));

        // Assert
        assertThat(outcome)
                .isEqualTo(new Failure(List.of(
                        new CompilerDiagnostic(
                                "LEXICAL_ERROR",
                                DiagnosticCategory.SYNTAX,
                                Optional.of("LEXING"),
                                "Invalid character",
                                Optional.of(new DiagnosticLocation(
                                        "Broken.jack",
                                        Optional.of(new SourceSpan(16, 16)),
                                        Optional.of(new SourcePosition(2, 3))))),
                        new CompilerDiagnostic(
                                "SYNTAX_ERROR",
                                DiagnosticCategory.SYNTAX,
                                Optional.of("PARSING"),
                                "Expected a declaration",
                                Optional.of(new DiagnosticLocation(
                                        "Broken.jack",
                                        Optional.of(new SourceSpan(18, 23)),
                                        Optional.of(new SourcePosition(2, 5))))))));
        verify(compilerService).compile(eq(List.of(source)), any(CompilationObserver.class));
        verifyNoMoreInteractions(compilerService);
        verifyNoInteractions(
                astOptimizationService,
                jackTextRenderingService,
                vmCompiler,
                mappings,
                hack,
                binary,
                assembly,
                validation);
    }

    @Test
    @DisplayName("Application passes optimization outputs to VM and trace assembly with one observer")
    void compilesStagesInOrder() {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        ClassNode originalClassNode = new ClassNode("Main", List.of(), List.of());
        JackAstCompilationResult.Success ast = new JackAstCompilationResult.Success(List.of(originalClassNode));
        List<ClassNode> classes = ast.classes();
        ClassNode optimizedClassNode = new ClassNode("Optimized", List.of(), List.of());
        AstOptimizationResult optimizationResult = new AstOptimizationResult(List.of(optimizedClassNode));
        List<RenderedJackClass> renderedOptimizedJackClasses =
                List.of(new JackTextRenderingService().render(optimizedClassNode));
        VmModule module = new VmModule("Main", List.of());
        RenderedVmModule rendered = new RenderedVmModule(module, "");
        List<RenderedVmModule> vmModules = List.of(rendered);
        VmProgram linkedProgram = new VmProgram(vmModules, List.of());
        VmBootstrapService bootstrapService = new VmBootstrapService(new VmTextRenderingService());
        VmBootstrap bootstrap = bootstrapService.createVmBootstrap(linkedProgram, CompilationObserver.NONE);
        PreparedVmProgram prepared = new PreparedVmProgram(List.of(bootstrap.module(), rendered), true);
        RenderedHackProgram executable = new RenderedHackProgram(List.of(), "", true);
        CompilationTrace trace = TraceContractFixtures.assignmentTrace();
        when(compilerService.compile(same(sources), any())).thenReturn(ast);
        doReturn(optimizationResult).when(astOptimizationService).optimize(same(classes), any(), any());
        when(jackTextRenderingService.renderClasses(eq(List.of()), any())).thenReturn(renderedOptimizedJackClasses);
        when(vmCompiler.compile(same(optimizationResult.finalClassNodes()), any()))
                .thenReturn(prepared);
        when(hack.compile(same(prepared.modules()), eq(true), any(), any(), any()))
                .thenReturn(executable);
        when(assembly.assemble(any(CollectedCompilation.class))).thenReturn(trace);

        // Act
        CompilationOutcome result = service.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class));

        // Assert
        ArgumentCaptor<CompilationObserver> observer = ArgumentCaptor.forClass(CompilationObserver.class);
        InOrder stages = inOrder(
                compilerService,
                astOptimizationService,
                jackTextRenderingService,
                vmCompiler,
                mappings,
                hack,
                binary,
                assembly,
                validation);
        stages.verify(compilerService).compile(same(sources), observer.capture());
        stages.verify(astOptimizationService).optimize(same(classes), any(), same(observer.getValue()));
        stages.verify(jackTextRenderingService).renderClasses(eq(List.of()), same(observer.getValue()));
        stages.verify(vmCompiler).compile(same(optimizationResult.finalClassNodes()), same(observer.getValue()));
        stages.verify(mappings).loadMappings();
        stages.verify(hack)
                .compile(same(prepared.modules()), eq(true), eq(List.of()), eq(List.of()), same(observer.getValue()));
        stages.verify(binary).compile(same(executable), same(observer.getValue()));
        ArgumentCaptor<CollectedCompilation> collectedCompilationCaptor =
                ArgumentCaptor.forClass(CollectedCompilation.class);
        stages.verify(assembly).assemble(collectedCompilationCaptor.capture());
        CollectedCompilation collectedCompilation = collectedCompilationCaptor.getValue();
        assertThat(collectedCompilation.sourceDocuments()).containsExactlyElementsOf(sources);
        assertThat(collectedCompilation.originalJackAst()).isSameAs(ast);
        assertThat(collectedCompilation.astOptimizationResult()).isSameAs(optimizationResult);
        assertThat(collectedCompilation.renderedOptimizedJackClasses())
                .containsExactlyElementsOf(renderedOptimizedJackClasses);
        assertThat(collectedCompilation.preparedVmProgram()).isSameAs(prepared);
        assertThat(collectedCompilation.hackProgram()).isSameAs(executable);
        assertThat(collectedCompilation.binaryResult())
                .isEqualTo(new BinaryCompilationResult.Success(renderedBinaryProgram));
        stages.verify(validation).validate(same(trace));
        stages.verifyNoMoreInteractions();
        assertThat(result).isEqualTo(new CompilationOutcome.Success(trace, List.of()));
    }

    @Test
    @DisplayName("An optimization failure stops VM generation and all following stages")
    void stopsOnOptimizationFailure() {
        // Arrange
        List<SourceDocument> sourceDocuments = JackSourceTestFactory.twoClassProgram();
        JackAstCompilationResult.Success checkedJackAst = new JackAstCompilationResult.Success(List.of());
        IllegalStateException optimizationFailure = new IllegalStateException("AST optimization failed");
        when(compilerService.compile(same(sourceDocuments), any())).thenReturn(checkedJackAst);
        doThrow(optimizationFailure)
                .when(astOptimizationService)
                .optimize(same(checkedJackAst.classes()), any(), any());

        // Act
        Throwable thrown = catchThrowable(
                () -> service.compile(sourceDocuments, List.of(), EnumSet.allOf(OptimizationRule.class)));

        // Assert
        assertThat(thrown).isSameAs(optimizationFailure);
        verifyNoInteractions(jackTextRenderingService, vmCompiler, mappings, hack, binary, assembly, validation);
    }

    @Test
    @DisplayName("A VM generation failure stops all later stages and trace projection")
    void stopsOnVmFailure() {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        JackAstCompilationResult.Success ast = new JackAstCompilationResult.Success(List.of());
        IllegalStateException failure = new IllegalStateException("VM generation failed");
        when(compilerService.compile(same(sources), any())).thenReturn(ast);
        when(vmCompiler.compile(same(ast.classes()), any())).thenThrow(failure);

        // Act
        Throwable thrown =
                catchThrowable(() -> service.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class)));

        // Assert
        assertThat(thrown).isSameAs(failure);
        verifyNoInteractions(mappings, hack, binary, assembly, validation);
    }

    @Test
    @DisplayName("A binary assembly failure prevents trace projection and propagates the program error")
    void stopsOnAssemblyFailure() {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        JackAstCompilationResult.Success compiled = new JackAstCompilationResult.Success(List.of());
        RenderedHackProgram executable = new RenderedHackProgram(List.of(), "", true);
        HackAssemblyException failure = new HackAssemblyException("Duplicate Hack label.");
        when(compilerService.compile(same(sources), any())).thenReturn(compiled);
        VmBootstrapService bootstrapService = new VmBootstrapService(new VmTextRenderingService());
        VmBootstrap bootstrap = bootstrapService.createVmBootstrap(program, CompilationObserver.NONE);
        PreparedVmProgram prepared = new PreparedVmProgram(List.of(bootstrap.module()), true);
        when(vmCompiler.compile(same(compiled.classes()), any())).thenReturn(prepared);
        when(hack.compile(same(prepared.modules()), eq(true), any(), any(), any()))
                .thenReturn(executable);
        when(binary.compile(same(executable), any())).thenThrow(failure);

        // Act
        Throwable thrown =
                catchThrowable(() -> service.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class)));

        // Assert
        assertThat(thrown).isSameAs(failure);
        verifyNoInteractions(assembly, validation);
    }

    @Test
    @DisplayName("CompilationService compiles binary output and validates the trace when bootstrap is disabled")
    void returnsValidatedTrace() {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        JackAstCompilationResult.Success compiled = new JackAstCompilationResult.Success(List.of());
        CompilationTrace trace = TraceContractFixtures.assignmentTrace();
        when(compilerService.compile(same(sources), any(CompilationObserver.class)))
                .thenReturn(compiled);
        when(assembly.assemble(any(CollectedCompilation.class))).thenReturn(trace);

        // Act
        CompilationOutcome outcome = service.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class));

        // Assert
        assertThat(outcome).isEqualTo(new CompilationOutcome.Success(trace, List.of()));
        verify(validation).validate(same(trace));
        verify(compilerService).compile(same(sources), any(CompilationObserver.class));
        verify(binary).compile(any(RenderedHackProgram.class), any(CompilationObserver.class));
    }

    @Test
    @DisplayName("An invalid assembled trace propagates an internal failure instead of success")
    void rejectsInvalidAssembledTrace() {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        JackAstCompilationResult.Success compiled = new JackAstCompilationResult.Success(List.of());
        CompilationTrace trace = TraceContractFixtures.assignmentTrace();
        TraceValidationException invalidTrace = new TraceValidationException("Missing fragment");
        when(compilerService.compile(same(sources), any(CompilationObserver.class)))
                .thenReturn(compiled);
        when(assembly.assemble(any(CollectedCompilation.class))).thenReturn(trace);
        doThrow(invalidTrace).when(validation).validate(trace);

        // Act
        Throwable failure =
                catchThrowable(() -> service.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class)));

        // Assert
        assertThat(failure).isSameAs(invalidTrace);
    }

    @Test
    @DisplayName("Preserves diagnostic order across documents from the analysis boundary")
    void collectsDiagnosticsAcrossDocuments() {
        // Arrange
        SourceDocument valid = new SourceDocument("Main.jack", JackSourceTestFactory.assignment());
        SourceDocument invalid = new SourceDocument("Helper.jack", "class Helper {\r\n  return\r\n}");
        SourceDocument empty = new SourceDocument("Empty.jack", "");
        List<SourceDocument> sources = List.of(valid, invalid, empty);
        JackCompilationDiagnostic syntaxError = new JackCompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "Expected a declaration",
                invalid.sourceFileName(),
                Optional.of(new SourceSpan(18, 23)),
                2,
                3);
        JackCompilationDiagnostic eofError = new JackCompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "Expected a class declaration",
                empty.sourceFileName(),
                Optional.empty(),
                1,
                1);
        when(compilerService.compile(same(sources), any(CompilationObserver.class)))
                .thenReturn(new JackAstCompilationResult.Failure(List.of(syntaxError, eofError)));

        // Act
        CompilationOutcome outcome = service.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class));

        // Assert
        assertThat(outcome)
                .isEqualTo(new Failure(List.of(
                        new CompilerDiagnostic(
                                "SYNTAX_ERROR",
                                DiagnosticCategory.SYNTAX,
                                Optional.of("PARSING"),
                                "Expected a declaration",
                                Optional.of(new DiagnosticLocation(
                                        "Helper.jack",
                                        Optional.of(new SourceSpan(18, 23)),
                                        Optional.of(new SourcePosition(2, 3))))),
                        new CompilerDiagnostic(
                                "SYNTAX_ERROR",
                                DiagnosticCategory.SYNTAX,
                                Optional.of("PARSING"),
                                "Expected a class declaration",
                                Optional.of(new DiagnosticLocation(
                                        "Empty.jack", Optional.empty(), Optional.of(new SourcePosition(1, 1))))))));
        verify(compilerService).compile(same(sources), any(CompilationObserver.class));
        verifyNoMoreInteractions(compilerService);
        verifyNoInteractions(
                astOptimizationService, jackTextRenderingService, vmCompiler, mappings, hack, assembly, validation);
    }

    @Test
    @DisplayName("Unexpected analysis failures are not converted into source diagnostics")
    void propagatesUnexpectedParserFailure() {
        // Arrange
        SourceDocument source =
                new SourceDocument(JackSourceTestFactory.SOURCE_FILE_NAME, JackSourceTestFactory.assignment());
        IllegalStateException parserFailure = new IllegalStateException("Parser implementation failed");
        when(compilerService.compile(eq(List.of(source)), any(CompilationObserver.class)))
                .thenThrow(parserFailure);

        // Act
        Throwable failure = catchThrowable(
                () -> service.compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class)));

        // Assert
        assertThat(failure).isSameAs(parserFailure);
    }

    @Test
    @DisplayName("CompilationService returns semantic diagnostics without invoking later compiler stages")
    void returnsSemanticFailure() {
        // Arrange
        SourceDocument source =
                new SourceDocument("Main.jack", "class Main { function int compute() { return missing; } }");
        JackCompilationDiagnostic diagnostic = new JackCompilationDiagnostic(
                DiagnosticCode.UNKNOWN_VARIABLE,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Unknown local 'missing'.",
                source.sourceFileName(),
                Optional.of(new SourceSpan(44, 50)),
                1,
                45);
        when(compilerService.compile(eq(List.of(source)), any(CompilationObserver.class)))
                .thenReturn(new JackAstCompilationResult.Failure(List.of(diagnostic)));

        // Act
        CompilationOutcome result = service.compile(List.of(source), List.of(), EnumSet.allOf(OptimizationRule.class));

        // Assert
        assertThat(result)
                .isEqualTo(new Failure(List.of(new CompilerDiagnostic(
                        "UNKNOWN_VARIABLE",
                        DiagnosticCategory.SEMANTIC,
                        Optional.of("SEMANTIC_ANALYSIS"),
                        "Unknown local 'missing'.",
                        Optional.of(new DiagnosticLocation(
                                "Main.jack",
                                Optional.of(new SourceSpan(44, 50)),
                                Optional.of(new SourcePosition(1, 45))))))));
        verify(compilerService).compile(eq(List.of(source)), any(CompilationObserver.class));
    }
}
