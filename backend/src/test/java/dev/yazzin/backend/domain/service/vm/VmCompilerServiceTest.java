package dev.yazzin.backend.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.Mockito.*;

import dev.yazzin.backend.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.PreparedVmProgram;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmBootstrap;
import dev.yazzin.backend.domain.model.compiler.vm.VmInstruction;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.infrastructure.os.OsVmModuleLoader;
import dev.yazzin.backend.support.compiler.CompiledTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;

@DisplayName("VM compilation of independently checked JACK fixtures")
class VmCompilerServiceTest {
    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Both input orders produce checked ASTs and separate named VM texts")
    void compilesCrossClassProgram(boolean reversed) {
        //Arrange
        List<SourceDocument> program = JackSourceTestFactory.twoClassProgram();
        List<SourceDocument> sources = reversed ? program.reversed() : program;
        List<String> expectedNames = List.of("Main", "Helper");
        List<String> expectedTexts = List.of(
                "function Main.compute 0\ncall Helper.value 0\nreturn",
                "function Helper.value 0\npush constant 2\npush constant 3\nadd\nreturn");

        //Act
        CompiledTestProgram result = CompilerTestFactory.compileVm(sources);

        //Assert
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
        //Arrange
        SourceDocument source = new SourceDocument("AnyFile.jack", "class Empty {}");

        //Act
        CompiledTestProgram result = CompilerTestFactory.compileVm(List.of(source));

        //Assert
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
        //Arrange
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

        //Act
        CompiledTestProgram result = CompilerTestFactory.compileVm(sources);

        //Assert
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
    void isolatesConcurrentCompilations() {
        //Arrange
        List<SourceDocument> sources = List.of(
                JackSourceTestFactory.vmProgram("LabelMain.jack"), JackSourceTestFactory.vmProgram("LabelHelper.jack"));
        CompiledTestProgram first = CompilerTestFactory.compileVm(sources);

        //Act
        List<CompletableFuture<CompiledTestProgram>> runs = IntStream.range(0, 8)
                .mapToObj(index -> CompletableFuture.supplyAsync(() -> CompilerTestFactory.compileVm(sources)))
                .toList();

        //Assert
        for (CompletableFuture<CompiledTestProgram> run : runs) {
            CompiledTestProgram result = run.join();
            assertThat(result.vmModules()).isEqualTo(first.vmModules());
            assertThat(result.classes().getFirst()).isNotSameAs(first.classes().getFirst());
        }
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("VM stage returns required OS functions and enables bootstrap only for Main.main")
    void preparesCompleteVmResult(boolean hasMain) {
        //Arrange
        String functionName = hasMain ? "main" : "compute";
        SourceDocument source = new SourceDocument(
                "Main.jack", "class Main { function void " + functionName + "() { do Math.multiply(2, 3); return; } }");
        JackAstCompilationResult.Success ast = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);
        VmTextRenderingService renderer = new VmTextRenderingService();
        VmProgramPreparationService preparation = new VmProgramPreparationService(
                new VmProgramAssemblyService(new OsVmModuleLoader().loadModules()),
                new VmLibrarySelectionService(),
                renderer,
                new VmBootstrapService(renderer));
        VmCompilerService service = new VmCompilerService(new VmCompiler(), renderer, preparation);

        //Act
        CompilationObserver observer = mock(CompilationObserver.class);
        PreparedVmProgram result = service.compile(ast.classes(), observer);

        //Assert
        assertThat(result.initializeStack()).isEqualTo(hasMain);
        if (hasMain) {
            ArgumentCaptor<VmBootstrap> bootstrap = ArgumentCaptor.forClass(VmBootstrap.class);
            verify(observer).vmBootstrapPrepared(bootstrap.capture());
            assertThat(result.modules().getFirst())
                    .isSameAs(bootstrap.getValue().module());
            assertThat(result.modules())
                    .extracting(module -> module.module().moduleName())
                    .containsExactly(
                            "Bootstrap_0", "Main", "Array", "Keyboard", "Math", "Memory", "Output", "Screen", "Sys");
        } else {
            verify(observer, never()).vmBootstrapPrepared(any());
            assertThat(result.modules())
                    .extracting(module -> module.module().moduleName())
                    .containsExactly("Main", "Math");
        }
        assertThat(result.modules())
                .filteredOn(module -> module.module().moduleName().equals("Main"))
                .singleElement()
                .satisfies(module -> assertThat(module.text()).startsWith("function Main." + functionName + " 0\n"));
        List<String> functions = result.modules().stream()
                .flatMap(module -> module.module().instructions().stream())
                .filter(VmInstruction.Function.class::isInstance)
                .map(VmInstruction.Function.class::cast)
                .map(VmInstruction.Function::functionName)
                .toList();
        assertThat(functions).contains("Math.multiply");
        assertThat(functions.contains("Sys.init")).isEqualTo(hasMain);
    }

    @Test
    @DisplayName("A VM compiler error propagates before rendering any module")
    void stopsBeforeRenderingOnGenerationFailure() {
        //Arrange
        VmCompiler compiler = mock(VmCompiler.class);
        VmTextRenderingService renderer = mock(VmTextRenderingService.class);
        VmProgramPreparationService preparation = mock(VmProgramPreparationService.class);
        VmCompilerService service = new VmCompilerService(compiler, renderer, preparation);
        ClassNode owner = new ClassNode("Main", List.of(), List.of());
        List<ClassNode> classes = List.of(owner);
        IllegalStateException expected = new IllegalStateException("VM generation failed");
        when(compiler.compile(classes, CompilationObserver.NONE)).thenThrow(expected);

        //Act
        Throwable failure = catchThrowable(() -> service.compile(classes, CompilationObserver.NONE));

        //Assert
        assertThat(failure).isSameAs(expected);
        verifyNoInteractions(renderer, preparation);
    }
}
