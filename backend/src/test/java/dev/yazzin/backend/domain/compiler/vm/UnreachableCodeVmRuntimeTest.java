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
@DisplayName("Unreachable code elimination preserves VM execution")
class UnreachableCodeVmRuntimeTest {
    @TempDir
    private Path directory;

    @ParameterizedTest
    @CsvSource({
        "'if (true) { let x = Main.tick(); let x = x + Main.tick(); } else { let x = Main.tick(); }', 5",
        "'if (false) { let x = Main.tick(); } else { let x = Main.tick(); }', 2",
        "'if (false) { let x = Main.tick(); }', 0",
        "'while (false) { let x = Main.tick(); }', 0",
        "'if (2) { let x = Main.tick(); } else { let x = 7; }', 2",
        "'if (0) { let x = 7; } else { let x = Main.tick(); }', 2",
        "'while (true) { return Main.tick(); }', 1"
    })
    @DisplayName("Original and optimized code preserve branch effects and independently specified results")
    void executesOriginalAndOptimizedPrograms(String statements, int expected) throws Exception {
        //Arrange
        String sourceCode = "class Main { static int count; "
                + "function int tick() { let count = count + 1; return count; } "
                + "function int compute() { var int x; let count = 0; let x = 0; "
                + statements + " return x + count; } }";
        SourceDocument source = new SourceDocument("Main.jack", sourceCode);
        CompiledTestProgram originalProgram = CompilerTestFactory.compileVm(List.of(source));
        List<ClassNode> optimizedClassNodes = new AstOptimizationService()
                .optimize(originalProgram.classes(), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE)
                .finalClassNodes();
        List<VmModule> optimizedModules = new VmCompiler().compile(optimizedClassNodes, CompilationObserver.NONE);
        VmTextRenderingService vmTextRenderingService = new VmTextRenderingService();
        List<RenderedVmModule> renderedOptimizedModules = optimizedModules.stream()
                .map(module -> new RenderedVmModule(module, vmTextRenderingService.render(module)))
                .toList();
        OfficialVmRuntime runtime = new OfficialVmRuntime();
        Path originalDirectory = Files.createDirectory(directory.resolve("original"));
        Path optimizedDirectory = Files.createDirectory(directory.resolve("optimized"));

        //Act
        OfficialVmRuntime.VmRun originalRun = runtime.run(
                originalDirectory,
                originalProgram.vmModules(),
                "Main.compute",
                List.of(),
                Map.of(),
                List.of(),
                List.of(),
                List.of());
        OfficialVmRuntime.VmRun optimizedRun = runtime.run(
                optimizedDirectory,
                renderedOptimizedModules,
                "Main.compute",
                List.of(),
                Map.of(),
                List.of(),
                List.of(),
                List.of());

        //Assert
        assertThat(originalRun.returnValue()).isEqualTo(expected);
        assertThat(optimizedRun.returnValue()).isEqualTo(expected);
    }
}
