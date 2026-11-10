package dev.yazzin.backend.nand2tetris.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.Mockito.*;

import dev.yazzin.backend.nand2tetris.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.vm.PreparedVmProgram;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmBootstrap;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.infrastructure.os.OsVmModuleLoader;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.AstAndVmTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.compiler.ConcurrentCompilations;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;

@DisplayName("VM compilation of independently checked JACK fixtures")
class VmCompilerServiceTest {
    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("VmCompilerService preserves module names and VM text in either input order")
    void compilesCrossClassProgram(boolean reversed) {
        // Arrange
        List<SourceDocument> program = JackSourceTestFactory.twoClassProgram();
        List<SourceDocument> sources = reversed ? program.reversed() : program;
        List<String> expectedNames = List.of("Main", "Helper");
        List<String> expectedTexts = List.of(
                "function Main.compute 0\ncall Helper.value 0\nreturn",
                "function Helper.value 0\npush constant 2\npush constant 3\nadd\nreturn");

        // Act
        AstAndVmTestProgram result = CompilerTestFactory.compileVm(sources);

        // Assert
        assertThat(result.classes())
                .extracting(ClassNode::name)
                .containsExactlyElementsOf(reversed ? expectedNames.reversed() : expectedNames);
        assertThat(result.vmModules())
                .extracting(module -> module.module().moduleName())
                .containsExactlyElementsOf(reversed ? expectedNames.reversed() : expectedNames);
        assertThat(result.vmModules())
                .extracting(RenderedVmModule::text)
                .containsExactlyElementsOf(reversed ? expectedTexts.reversed() : expectedTexts);
        assertThat(result.vmModules())
                .allSatisfy(module -> assertThat(module.module().instructions()).isNotEmpty());
    }

    @Test
    @DisplayName("A class without subroutines retains its named empty module")
    void compilesEmptyClass() {
        // Arrange
        SourceDocument source = new SourceDocument("AnyFile.jack", "class Empty {}");

        // Act
        AstAndVmTestProgram result = CompilerTestFactory.compileVm(List.of(source));

        // Assert
        assertThat(result.classes()).extracting(ClassNode::name).containsExactly("Empty");
        assertThat(result.vmModules()).singleElement().satisfies(module -> {
            assertThat(module.module().moduleName()).isEqualTo("Empty");
            assertThat(module.module().instructions()).isEmpty();
            assertThat(module.text()).isEmpty();
        });
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Labels count continuously across nested statements, subroutines and files in request order")
    void numbersLabelsAcrossProgram(boolean reversed) {
        // Arrange
        List<SourceDocument> program = List.of(
                JackSourceTestFactory.vmProgram("LabelMain.jack"), JackSourceTestFactory.vmProgram("LabelHelper.jack"));
        List<SourceDocument> sources = reversed ? program.reversed() : program;
        List<String> expectedLabels = reversed
                ? List.of(
                        "IF_TRUE_0",
                        "IF_FALSE_0",
                        "IF_TRUE_1",
                        "IF_TRUE_2",
                        "IF_FALSE_2",
                        "IF_FALSE_1",
                        "WHILE_TEST_3",
                        "WHILE_BODY_3",
                        "WHILE_END_3")
                : List.of(
                        "IF_TRUE_0",
                        "IF_TRUE_1",
                        "IF_FALSE_1",
                        "IF_FALSE_0",
                        "WHILE_TEST_2",
                        "WHILE_BODY_2",
                        "WHILE_END_2",
                        "IF_TRUE_3",
                        "IF_FALSE_3");

        // Act
        AstAndVmTestProgram result = CompilerTestFactory.compileVm(sources);

        // Assert
        List<String> labels = result.vmModules().stream()
                .flatMap(module -> module.module().instructions().stream())
                .filter(VmInstruction.Label.class::isInstance)
                .map(VmInstruction.Label.class::cast)
                .map(VmInstruction.Label::name)
                .toList();
        assertThat(labels).containsExactlyElementsOf(expectedLabels).doesNotHaveDuplicates();
    }

    @Test
    @DisplayName("Repeated and concurrent compilations retain independent symbols and deterministic VM output")
    void isolatesConcurrentCompilations() throws Exception {
        // Arrange
        List<SourceDocument> sources = List.of(
                JackSourceTestFactory.vmProgram("LabelMain.jack"), JackSourceTestFactory.vmProgram("LabelHelper.jack"));
        AstAndVmTestProgram first = CompilerTestFactory.compileVm(sources);

        // Act
        List<AstAndVmTestProgram> completedRuns =
                ConcurrentCompilations.repeat(8, () -> CompilerTestFactory.compileVm(sources));

        // Assert
        for (AstAndVmTestProgram result : completedRuns) {
            assertThat(result.vmModules()).isEqualTo(first.vmModules());
            assertThat(result.classes().getFirst()).isNotSameAs(first.classes().getFirst());
        }
    }

    @Test
    @DisplayName("Main.main enables bootstrap and all required OS initialization functions")
    void preparesBootstrapForMain() {
        // Arrange
        List<ClassNode> classes = mathCallingClass("main");
        VmCompilerService service = serviceWithBundledOs();
        CompilationObserver observer = mock(CompilationObserver.class);

        // Act
        PreparedVmProgram result = service.compile(classes, observer);

        // Assert
        assertThat(result.initializeStack()).isTrue();
        ArgumentCaptor<VmBootstrap> bootstrap = ArgumentCaptor.forClass(VmBootstrap.class);
        verify(observer).vmBootstrapPrepared(bootstrap.capture());
        assertThat(result.modules().getFirst()).isSameAs(bootstrap.getValue().module());
        assertThat(result.modules())
                .extracting(module -> module.module().moduleName())
                .containsExactly(
                        "Bootstrap_0",
                        "Main",
                        "Array",
                        "Keyboard",
                        "Math",
                        "Memory",
                        "Output",
                        "Screen",
                        "String",
                        "Sys");
        assertThat(functionNames(result)).contains("Main.main", "Math.multiply", "Sys.init");
        assertThat(result.modules())
                .filteredOn(module -> module.module().moduleName().equals("Main"))
                .singleElement()
                .satisfies(module -> assertThat(module.text()).startsWith("function Main.main 0\n"));
    }

    @Test
    @DisplayName("A standalone class includes required Math functions without startup")
    void preparesStandaloneClassWithoutBootstrap() {
        // Arrange
        List<ClassNode> classes = mathCallingClass("compute");
        VmCompilerService service = serviceWithBundledOs();
        CompilationObserver observer = mock(CompilationObserver.class);

        // Act
        PreparedVmProgram result = service.compile(classes, observer);

        // Assert
        assertThat(result.initializeStack()).isFalse();
        verify(observer, never()).vmBootstrapPrepared(any());
        assertThat(result.modules())
                .extracting(module -> module.module().moduleName())
                .containsExactly("Main", "Math");
        assertThat(functionNames(result))
                .contains("Main.compute", "Math.multiply")
                .doesNotContain("Sys.init");
        assertThat(result.modules().getFirst().text()).startsWith("function Main.compute 0\n");
    }

    /** Creates a checked class whose function calls Math and returns no value. */
    private List<ClassNode> mathCallingClass(String functionName) {
        SourceDocument source = new SourceDocument(
                "Main.jack", "class Main { function void " + functionName + "() { do Math.multiply(2, 3); return; } }");
        JackAstCompilationResult result =
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        return ((JackAstCompilationResult.Success) result).classes();
    }

    /** Uses the real bundled library selection and bootstrap stages. */
    private VmCompilerService serviceWithBundledOs() {
        VmTextRenderingService renderer = new VmTextRenderingService();
        VmProgramPreparationService preparation = new VmProgramPreparationService(
                new VmProgramAssemblyService(new OsVmModuleLoader().loadModules()),
                new VmLibrarySelectionService(),
                renderer,
                new VmBootstrapService(renderer));
        return new VmCompilerService(new VmCompiler(), renderer, preparation);
    }

    /** Lists complete function bodies included in the executable VM program. */
    private List<String> functionNames(PreparedVmProgram program) {
        return program.modules().stream()
                .flatMap(module -> module.module().instructions().stream())
                .filter(VmInstruction.Function.class::isInstance)
                .map(VmInstruction.Function.class::cast)
                .map(VmInstruction.Function::functionName)
                .toList();
    }

    @Test
    @DisplayName("A VM compiler error propagates before rendering any module")
    void stopsBeforeRenderingOnGenerationFailure() {
        // Arrange
        VmCompiler compiler = mock(VmCompiler.class);
        VmTextRenderingService renderer = mock(VmTextRenderingService.class);
        VmProgramPreparationService preparation = mock(VmProgramPreparationService.class);
        VmCompilerService service = new VmCompilerService(compiler, renderer, preparation);
        ClassNode owner = new ClassNode("Main", List.of(), List.of());
        List<ClassNode> classes = List.of(owner);
        IllegalStateException expected = new IllegalStateException("VM generation failed");
        when(compiler.compile(classes, CompilationObserver.NONE)).thenThrow(expected);

        // Act
        Throwable failure = catchThrowable(() -> service.compile(classes, CompilationObserver.NONE));

        // Assert
        assertThat(failure).isSameAs(expected);
        verifyNoInteractions(renderer, preparation);
    }
}
