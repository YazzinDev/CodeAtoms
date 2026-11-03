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
@DisplayName("Constant propagation preserves VM execution")
class ConstantPropagationVmRuntimeTest {
    @TempDir
    private Path directory;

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
    @DisplayName("Original and optimized VM code produce the expected result")
    void executesOriginalAndOptimizedPrograms(String statements, int expected) throws Exception {
        //Arrange
        String sourceCode = "class Main { static int count; "
                + "function boolean flag() { return true; } "
                + "function int tick() { let count = count + 1; return count; } "
                + "function int compute() { var int x, y; let count = 0; " + statements + " } }";
        CompiledTestProgram originalProgram =
                CompilerTestFactory.compileVm(List.of(new SourceDocument("Main.jack", sourceCode)));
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
