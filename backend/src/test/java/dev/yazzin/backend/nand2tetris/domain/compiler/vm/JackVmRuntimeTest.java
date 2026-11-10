package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.AstAndVmTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import dev.yazzin.backend.support.runtime.VmProgramTestRunner;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("vm-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Generated VM execution on the Nand2Tetris desktop tools and OS")
class JackVmRuntimeTest {
    private final VmProgramTestRunner vmProgramTestRunner = new VmProgramTestRunner();

    @TempDir
    private Path directory;

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Cross-class calls execute to five and the changed helper executes to eleven")
    void executesCrossClassCall(boolean changed) throws Exception {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        if (changed) {
            sources = List.of(
                    sources.getFirst(),
                    new SourceDocument("Helper.jack", "class Helper { function int value() { return 4 + 7; } }"));
        }

        // Act
        List<RenderedVmModule> modules = compileModules(sources);
        VmExecutionResult vmExecutionResult = vmProgramTestRunner.runFunction(
                directory, modules, "Main.compute", List.of(), Map.of(), List.of(), List.of(), List.of());

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(changed ? 11 : 5);
    }

    @ParameterizedTest
    @CsvSource({
        "Counter, run, 25",
        "Arrays, run, 36",
        "Text, run, 157",
        "Text, empty, 0",
        "Operators, arithmetic, 24",
        "Operators, bits, 6",
        "Operators, complement, -1",
        "Operators, comparisons, -1",
        "Operators, order, -1",
        "Marker, distinct, -1",
        "Flow, zeroIterations, 0"
    })
    @DisplayName("Objects, arrays, strings, operators and evaluation order produce independent results")
    void executesLanguageConstructs(String className, String functionName, int expectedReturnValue) throws Exception {
        // Arrange
        List<SourceDocument> sources = List.of(JackSourceTestFactory.vmProgram(className + ".jack"));

        // Act
        List<RenderedVmModule> modules = compileModules(sources);
        VmExecutionResult vmExecutionResult = vmProgramTestRunner.runFunction(
                directory,
                modules,
                className + "." + functionName,
                List.of(),
                Map.of(),
                List.of(),
                List.of(),
                List.of());

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(expectedReturnValue);
    }

    @ParameterizedTest
    @CsvSource({
        "compute, 0, 3",
        "compute, 5, 5",
        "branch, 2, -1",
        "branch, 0, 0",
        "noElse, 2, 3",
        "noElse, 0, 0",
        "factorial, 5, 120"
    })
    @DisplayName("Branches, zero-iteration loops and recursive calls execute with correct program-wide labels")
    void executesControlFlow(String functionName, int argument, int expectedReturnValue) throws Exception {
        // Arrange
        List<SourceDocument> sources = List.of(JackSourceTestFactory.vmProgram("Flow.jack"));

        // Act
        List<RenderedVmModule> modules = compileModules(sources);
        VmExecutionResult vmExecutionResult = vmProgramTestRunner.runFunction(
                directory,
                modules,
                "Flow." + functionName,
                List.of(argument),
                Map.of(),
                List.of(),
                List.of(),
                List.of());

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(expectedReturnValue);
    }

    @Test
    @DisplayName("Equal static indices in different class modules keep independent values")
    void isolatesStaticNamespaces() throws Exception {
        // Arrange
        List<SourceDocument> sources = List.of(
                JackSourceTestFactory.vmProgram("StaticMain.jack"),
                JackSourceTestFactory.vmProgram("StaticHelper.jack"));

        // Act
        List<RenderedVmModule> modules = compileModules(sources);
        VmExecutionResult vmExecutionResult = vmProgramTestRunner.runFunction(
                directory, modules, "Main.compute", List.of(), Map.of(), List.of(), List.of(), List.of());

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(5);
    }

    @ParameterizedTest
    @CsvSource({"Seven, 7", "Average, 4", "ComplexArrays, 5"})
    @DisplayName("Official console programs execute with real OS output and deterministic integer input")
    void executesOfficialConsolePrograms(String program, int expectedFirstPrintedValue) throws Exception {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, "Main.jack");
        List<Integer> observedRamAddresses =
                program.equals("ComplexArrays") ? List.of(9000, 9001, 9002, 9003, 9004) : List.of(9000);

        // Act
        List<RenderedVmModule> modules = compileModules(sources);
        VmExecutionResult vmExecutionResult = vmProgramTestRunner.runFunction(
                directory,
                modules,
                "Main.main",
                List.of(),
                Map.of(),
                observedRamAddresses,
                program.equals("Average") ? List.of(3, 2, 4, 6) : List.of(),
                List.of());

        // Assert
        assertThat(vmExecutionResult.observedRamValues().getFirst()).isEqualTo(expectedFirstPrintedValue);
        if (program.equals("ComplexArrays")) {
            assertThat(vmExecutionResult.observedRamValues()).containsExactly(5, 40, 0, 77, 110);
        }
    }

    @Test
    @DisplayName("Official ConvertToBin stores the sixteen least-significant-first bits of forty-two")
    void executesOfficialBinaryConversion() throws Exception {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram("ConvertToBin", "Main.jack");
        List<Integer> observedRamAddresses =
                IntStream.rangeClosed(8001, 8016).boxed().toList();
        List<Integer> expectedBitValues =
                IntStream.range(0, 16).map(bit -> (42 >> bit) & 1).boxed().toList();

        // Act
        List<RenderedVmModule> modules = compileModules(sources);
        VmExecutionResult vmExecutionResult = vmProgramTestRunner.runFunction(
                directory,
                modules,
                "Main.main",
                List.of(),
                Map.of(8000, 42),
                observedRamAddresses,
                List.of(),
                List.of());

        // Assert
        assertThat(vmExecutionResult.observedRamValues()).containsExactlyElementsOf(expectedBitValues);
    }

    @ParameterizedTest
    @CsvSource({
        "Square, Main.jack Square.jack SquareGame.jack, 81",
        "Pong, Main.jack Ball.jack Bat.jack PongGame.jack, 140"
    })
    @DisplayName("Official games initialize, run and dispose using scripted quit-key input")
    void executesOfficialGameLifecycle(String program, String files, int quitKey) throws Exception {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, files.split(" "));

        // Act
        List<RenderedVmModule> modules = compileModules(sources);
        VmExecutionResult vmExecutionResult = vmProgramTestRunner.runFunction(
                directory, modules, "Main.main", List.of(), Map.of(), List.of(), List.of(), List.of(quitKey, 0));

        // Assert
        assertThat(vmExecutionResult.returnValue()).isZero();
    }

    /**
     * Executes the complete compiler output without rendering or generating it again in the harness.
     */
    private List<RenderedVmModule> compileModules(List<SourceDocument> sources) {
        AstAndVmTestProgram compiledProgram = CompilerTestFactory.compileVm(sources);
        return (compiledProgram).vmModules();
    }
}
