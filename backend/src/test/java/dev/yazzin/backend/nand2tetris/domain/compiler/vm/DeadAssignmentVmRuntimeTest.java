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
import dev.yazzin.backend.support.source.JackSourceTestFactory;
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
@DisplayName("Dead assignment elimination preserves VM execution")
class DeadAssignmentVmRuntimeTest {
    @TempDir
    private Path directory;

    @ParameterizedTest
    @CsvSource({
        "'let x = 5; let x = 7; return x;', 7",
        "'let x = 5; let y = x; return 0;', 0",
        "'let x = Main.tick(); let x = 2; return x + count;', 3",
        "'let x = Main.tick() * 2; return count;', 1",
        "'let x = count / 2; return count;', 0",
        "'let x = Main.tick() / 2; return count;', 1",
        "'let data = Array.new(1); let data[0] = 42; let x = data[0]; return 0;', 0",
        "'let data = Array.new(1); let data[0] = 42; let x = data[Main.tick() - 1]; return count;', 1",
        "'let x = 1; while (x < 4) { let y = x; let x = x + 1; } return x;', 4",
        "'let x = Main.tick(); if (x) { return x; } return 0;', 1"
    })
    @DisplayName("Dead assignment elimination preserves VM return values and call effects")
    void executesOriginalAndOptimizedPrograms(String statements, int expectedReturnValue) throws Exception {
        // Arrange
        String source = JackSourceTestFactory.optimizationProgram("dead-assignment", "Main.jack")
                .sourceCode()
                .replace("return 0; // TEST_STATEMENTS", statements);
        AstAndVmTestProgram originalProgram =
                CompilerTestFactory.compileVm(List.of(new SourceDocument("Main.jack", source)));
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
