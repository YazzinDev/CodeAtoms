package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.AstAndVmTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import dev.yazzin.backend.support.runtime.VmProgramTestRunner;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("vm-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Constant folding preserves signed VM results")
class ConstantFoldingVmRuntimeTest {
    @TempDir
    private Path directory;

    @ParameterizedTest
    @CsvSource({
        "'0 - 5', -5", "'32767 + 1', -32768", "'(~32767) - 1', 32767",
        "'32767 * 2', -2", "'(-5) / 2', -2", "'(~32767) / (-1)', -32768",
        "'(~32767) < 1', -1", "'~0', -1"
    })
    @DisplayName("Original and optimized VM programs return the same independently specified 16-bit value")
    void executesOriginalAndOptimizedPrograms(String expression, int expectedReturnValue) throws Exception {
        // Arrange
        SourceDocument source =
                new SourceDocument("Main.jack", "class Main { function int compute() { return " + expression + "; } }");
        AstAndVmTestProgram originalProgram = CompilerTestFactory.compileVm(List.of(source));
        VmProgramTestRunner vmProgramTestRunner = new VmProgramTestRunner();
        Path originalDirectory = Files.createDirectory(directory.resolve("original"));
        Path optimizedDirectory = Files.createDirectory(directory.resolve("optimized"));

        // Act
        List<ClassNode> optimizedClassNodes = new AstOptimizationService()
                .optimize(originalProgram.classes(), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE)
                .finalClassNodes();
        List<VmModule> optimizedModules = new VmCompiler().compile(optimizedClassNodes, CompilationObserver.NONE);
        VmTextRenderingService vmTextRenderingService = new VmTextRenderingService();
        List<RenderedVmModule> renderedOptimizedModules = optimizedModules.stream()
                .map(module -> new RenderedVmModule(module, vmTextRenderingService.render(module)))
                .toList();

        VmExecutionResult originalVmExecutionResult = vmProgramTestRunner.runFunction(
                originalDirectory,
                originalProgram.vmModules(),
                "Main.compute",
                List.of(),
                Map.of(),
                List.of(),
                List.of(),
                List.of());
        VmExecutionResult optimizedVmExecutionResult = vmProgramTestRunner.runFunction(
                optimizedDirectory,
                renderedOptimizedModules,
                "Main.compute",
                List.of(),
                Map.of(),
                List.of(),
                List.of(),
                List.of());

        // Assert
        assertThat(originalVmExecutionResult.returnValue()).isEqualTo(expectedReturnValue);
        assertThat(optimizedVmExecutionResult.returnValue()).isEqualTo(expectedReturnValue);
    }
}
