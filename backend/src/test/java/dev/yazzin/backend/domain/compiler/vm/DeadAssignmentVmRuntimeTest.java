package dev.yazzin.backend.domain.compiler.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmModule;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.support.compiler.CompiledTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("vm-runtime")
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
    @DisplayName("Original and optimized programs preserve results and call effects")
    void executesOriginalAndOptimizedPrograms(String statements, int expected) throws Exception {
        //Arrange
        String source = JackSourceTestFactory.optimizationProgram("dead-assignment", "Main.jack")
                .sourceCode()
                .replace("return 0; // TEST_STATEMENTS", statements);
        CompiledTestProgram originalProgram =
                CompilerTestFactory.compileVm(List.of(new SourceDocument("Main.jack", source)));
        List<ClassNode> optimizedClasses = new AstOptimizationService()
                .optimize(originalProgram.classes(), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE)
                .finalClassNodes();
        List<VmModule> optimizedModules = new VmCompiler().compile(optimizedClasses, CompilationObserver.NONE);
        VmTextRenderingService renderer = new VmTextRenderingService();
        List<RenderedVmModule> optimizedVm = optimizedModules.stream()
                .map(module -> new RenderedVmModule(module, renderer.render(module)))
                .toList();
        OfficialVmRuntime runtime = new OfficialVmRuntime();
        Path originalDirectory = Files.createDirectory(directory.resolve("original"));
        Path optimizedDirectory = Files.createDirectory(directory.resolve("optimized"));

        //Act
        OfficialVmRuntime.VmRun original = runtime.run(
                originalDirectory,
                originalProgram.vmModules(),
                "Main.compute",
                List.of(),
                Map.of(),
                List.of(),
                List.of(),
                List.of());
        OfficialVmRuntime.VmRun optimized = runtime.run(
                optimizedDirectory, optimizedVm, "Main.compute", List.of(), Map.of(), List.of(), List.of(), List.of());

        //Assert
        assertThat(original.returnValue()).isEqualTo(expected);
        assertThat(optimized.returnValue()).isEqualTo(expected);
    }
}
