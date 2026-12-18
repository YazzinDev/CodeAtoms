package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.AstAndVmTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import dev.yazzin.backend.support.runtime.VmProgramTestRunner;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("vm-runtime")
@DisplayName("Constant propagation preserves VM execution")
class ConstantPropagationVmRuntimeTest {
    @TempDir
    private Path directory;

    @Test
    @DisplayName("Propagation alone preserves a wrapped product through signed division in the VM")
    void executesPropagatedArithmetic() throws Exception {
        // Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("constant-propagation", "Main.jack");
        AstAndVmTestProgram program = CompilerTestFactory.compileVm(List.of(source));

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(program.classes(), Set.of(OptimizationRule.CONSTANT_PROPAGATION), CompilationObserver.NONE);
        VmTextRenderingService renderer = new VmTextRenderingService();
        List<RenderedVmModule> modules = new VmCompiler()
                .compile(result.finalClassNodes(), CompilationObserver.NONE).stream()
                        .map(module -> new RenderedVmModule(module, renderer.render(module)))
                        .toList();
        VmExecutionResult execution = new VmProgramTestRunner()
                .runFunction(directory, modules, "Main.compute", List.of(), Map.of(), List.of(), List.of(), List.of());

        // Assert
        assertThat(result.steps()).hasSize(2);
        assertThat(execution.returnValue()).isEqualTo(-1);
    }

    @ParameterizedTest
    @CsvSource({
        "'let y = x; return y + 3;', 3",
        "'let x = 5; let y = x + 3; return y;', 8",
        "'if (Main.flag()) { let x = 7; } else { let x = 7; } return x;', 7",
        "'if (Main.flag()) { let x = 5; } else { let x = 7; } return x;', 5",
        "'let x = 1; while (x < 4) { let x = x + 1; } return x;', 4",
        "'let x = Main.tick(); let y = Main.tick(); return x + y + count;', 5",
        "'let x = 32767 + 1; return x;', -32768"
    })
    @DisplayName("Constant propagation preserves VM return values and call effects")
    void executesOriginalAndOptimizedPrograms(String statements, int expectedReturnValue) throws Exception {
        // Arrange
        SourceDocument template =
                JackSourceTestFactory.optimizationProgram("constant-propagation/runtime-template", "Main.jack");
        String sourceCode = template.sourceCode().replace("return 0; // TEST_STATEMENTS", statements);
        SourceDocument source = new SourceDocument(template.sourceFileName(), sourceCode);
        AstAndVmTestProgram originalProgram = CompilerTestFactory.compileVm(List.of(source));
        VmProgramTestRunner vmProgramTestRunner = new VmProgramTestRunner();
        Path originalDirectory = Files.createDirectory(directory.resolve("original"));
        Path optimizedDirectory = Files.createDirectory(directory.resolve("optimized"));

        // Act
        List<ClassNode> optimizedClasses = new AstOptimizationService()
                .optimize(originalProgram.classes(), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE)
                .finalClassNodes();
        List<VmModule> optimizedModules = new VmCompiler().compile(optimizedClasses, CompilationObserver.NONE);
        VmTextRenderingService renderer = new VmTextRenderingService();
        List<RenderedVmModule> optimizedVm = optimizedModules.stream()
                .map(module -> new RenderedVmModule(module, renderer.render(module)))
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
                optimizedDirectory, optimizedVm, "Main.compute", List.of(), Map.of(), List.of(), List.of(), List.of());

        // Assert
        assertThat(originalVmExecutionResult.returnValue()).isEqualTo(expectedReturnValue);
        assertThat(optimizedVmExecutionResult.returnValue()).isEqualTo(expectedReturnValue);
    }
}
