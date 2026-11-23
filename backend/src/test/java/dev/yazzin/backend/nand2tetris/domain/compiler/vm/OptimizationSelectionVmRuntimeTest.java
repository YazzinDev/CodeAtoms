package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.AstAndVmTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import dev.yazzin.backend.support.runtime.VmProgramTestRunner;
import java.nio.file.Path;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("vm-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Selected rules preserve VM execution")
class OptimizationSelectionVmRuntimeTest {
    @TempDir
    private Path directory;

    @ParameterizedTest
    @ValueSource(
            strings = {
                "NONE",
                "ALL",
                "CONSTANT_FOLDING",
                "CONSTANT_PROPAGATION",
                "UNREACHABLE_CODE_ELIMINATION",
                "DEAD_ASSIGNMENT_ELIMINATION",
                "UNUSED_VARIABLE_ELIMINATION"
            })
    @DisplayName("No rules, all rules and each individual rule preserve the program result and call effects")
    void executesSelectedOptimizations(String selection) throws Exception {
        // Arrange
        SourceDocument source = new SourceDocument("Main.jack", """
                class Main {
                    static int unusedStatic, calls;
                    function int effect() { let calls = calls + 1; return 9; }
                    function int compute() {
                        var int unreferenced, x, unused;
                        let calls = 0;
                        let x = 2 + 3;
                        let unused = Main.effect();
                        if (false) { let x = 99; }
                        return x + calls;
                    }
                }
                """);
        AstAndVmTestProgram originalProgram = CompilerTestFactory.compileVm(List.of(source));
        Set<OptimizationRule> selectedRules = switch (selection) {
            case "NONE" -> Set.of();
            case "ALL" -> EnumSet.allOf(OptimizationRule.class);
            default -> Set.of(OptimizationRule.valueOf(selection));
        };

        // Act
        List<ClassNode> finalClassNodes = new AstOptimizationService()
                .optimize(originalProgram.classes(), selectedRules, CompilationObserver.NONE)
                .finalClassNodes();
        VmTextRenderingService renderer = new VmTextRenderingService();
        List<RenderedVmModule> modules = new VmCompiler()
                .compile(finalClassNodes, CompilationObserver.NONE).stream()
                        .map(module -> new RenderedVmModule(module, renderer.render(module)))
                        .toList();

        VmExecutionResult vmExecutionResult = new VmProgramTestRunner()
                .runFunction(directory, modules, "Main.compute", List.of(), Map.of(), List.of(), List.of(), List.of());

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(6);
    }
}
