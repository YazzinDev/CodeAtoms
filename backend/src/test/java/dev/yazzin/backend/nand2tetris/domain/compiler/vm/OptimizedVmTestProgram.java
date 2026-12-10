package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver.NONE;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.expectedVmText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import dev.yazzin.backend.support.runtime.VmProgramTestRunner;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Holds the optimization steps for one Jack class and the VM code generated from its final AST. */
record OptimizedVmTestProgram(
        String resourceFolder, AstOptimizationResult optimizationResult, RenderedVmModule vmModule) {
    /** Loads Main.jack from the given test folder and compiles it with the selected rules. */
    static OptimizedVmTestProgram compile(String programFolder, Set<OptimizationRule> rules) {
        String resourceFolder = "optimization-experiments/" + programFolder;
        SourceDocument source = JackSourceTestFactory.optimizationProgram(resourceFolder, "Main.jack");
        JackAstCompilationResult jackResult = CompilerTestFactory.jackCompiler().compile(List.of(source), NONE);
        assertThat(jackResult).isInstanceOf(JackAstCompilationResult.Success.class);
        List<ClassNode> checkedClasses = ((JackAstCompilationResult.Success) jackResult).classes();

        AstOptimizationResult optimizationResult = new AstOptimizationService().optimize(checkedClasses, rules, NONE);
        VmModule module = new VmCompiler()
                .compile(optimizationResult.finalClassNodes(), NONE)
                .getFirst();
        String vmText = new VmTextRenderingService().render(module);
        return new OptimizedVmTestProgram(resourceFolder, optimizationResult, new RenderedVmModule(module, vmText));
    }

    /** Compares all generated VM commands with the expected file in the program folder. */
    void assertVmMatchesFile(String expectedFileName) {
        assertThat(vmModule.text())
                .isEqualTo(expectedVmText("/jack-programs/" + resourceFolder + "/" + expectedFileName));
    }

    /** Checks which rule ran and which Jack text it changed. Step numbers start at one. */
    void assertJackChange(int stepNumber, OptimizationRule expectedRule, String originalText, String replacementText) {
        AstOptimizationStep step = optimizationResult.steps().get(stepNumber - 1);
        assertThat(step.rule()).as("Rule at step %d", stepNumber).isEqualTo(expectedRule);
        JackTextRenderingService jackTextRenderingService = new JackTextRenderingService();
        String originalJack = jackTextRenderingService
                .render(step.originalClassNode())
                .text()
                .replaceAll("\\s+", " ")
                .strip();
        String optimizedJack =
                jackTextRenderingService.render(step.optimizedClassNode()).text();
        assertThat(originalJack).as("Change at step %d", stepNumber).containsOnlyOnce(originalText);
        assertThat(optimizedJack)
                .as("Jack after step %d", stepNumber)
                .isEqualToNormalizingWhitespace(originalJack.replace(originalText, replacementText));
    }

    /** Executes Main.run without arguments or keyboard input and reads the requested RAM addresses in order. */
    VmExecutionResult runMain(Path directory, Map<Integer, Integer> initialRam, List<Integer> observedRamAddresses)
            throws IOException, InterruptedException {
        return new VmProgramTestRunner()
                .runFunction(
                        directory,
                        List.of(vmModule),
                        "Main.run",
                        List.of(),
                        initialRam,
                        observedRamAddresses,
                        List.of(),
                        List.of());
    }
}
