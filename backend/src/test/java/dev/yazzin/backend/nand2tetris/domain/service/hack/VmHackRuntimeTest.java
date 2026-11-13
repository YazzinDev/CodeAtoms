package dev.yazzin.backend.nand2tetris.domain.service.hack;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.hack.HackCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmBootstrapService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.compiler.VmModuleTestFactory;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import dev.yazzin.backend.support.runtime.HackProgramTestRunner;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.nio.file.Path;
import java.util.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

@Tag("hack-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Production VM mappings executed by the Nand2Tetris desktop CPU emulator")
class VmHackRuntimeTest {
    @TempDir
    Path directory;

    private final HackProgramTestRunner hackProgramTestRunner = new HackProgramTestRunner();

    @ParameterizedTest
    @CsvSource({
        "LOCAL,2,302",
        "ARGUMENT,2,402",
        "THIS,2,3002",
        "THAT,2,3012",
        "TEMP,0,5",
        "TEMP,7,12",
        "POINTER,0,3",
        "POINTER,1,4",
        "STATIC,3,16"
    })
    @DisplayName("Push and pop use each segment's actual base and preserve VM temp storage")
    void executesMemoryVariants(VmSegment segment, int index, int expectedSegmentRamAddress) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        RenderedVmModule module = VmModuleTestFactory.renderModule(
                "One",
                new VmInstruction.Push(VmSegment.CONSTANT, 1234),
                new VmInstruction.Pop(segment, index),
                new VmInstruction.Push(segment, index));
        Map<Integer, Integer> initialRamValues = Map.of(0, 256, 1, 300, 2, 400, 3, 3000, 4, 3010);
        String assembly = translate(List.of(module), false).text() + "\n" + halt();

        // Act
        List<Integer> observedRamValues = hackProgramTestRunner.runAssembly(
                directory, assembly, initialRamValues, List.of(0, 256, expectedSegmentRamAddress), 2000);

        // Assert
        assertThat(observedRamValues).containsExactly(257, 1234, 1234);
    }

    @ParameterizedTest
    @CsvSource({"ADD,7,3,10", "SUB,7,3,4", "AND,6,3,2", "OR,6,3,7", "NEG,7,0,-7", "NOT,7,0,-8"})
    @DisplayName("Arithmetic leaves one correct result on the stack")
    void executesArithmetic(VmArithmeticCommand command, int left, int right, int expectedStackValue) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        boolean unary = command == VmArithmeticCommand.NEG || command == VmArithmeticCommand.NOT;
        RenderedVmModule module = VmModuleTestFactory.renderModule("One", new VmInstruction.Arithmetic(command));
        Map<Integer, Integer> initialRamValues = Map.of(0, unary ? 257 : 258, 256, left, 257, right);

        // Act
        List<Integer> observedRamValues = hackProgramTestRunner.runAssembly(
                directory,
                translate(List.of(module), false).text() + "\n" + halt(),
                initialRamValues,
                List.of(0, 256),
                2000);

        // Assert
        assertThat(observedRamValues).containsExactly(257, expectedStackValue);
    }

    @ParameterizedTest
    @EnumSource(
            value = VmArithmeticCommand.class,
            names = {"EQ", "LT", "GT"})
    @DisplayName("Comparisons handle every pair of signed boundary values without overflow")
    void executesSignedComparisons(VmArithmeticCommand command) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        int[] signedBoundaryOperands = {-32768, -32767, -1, 0, 1, 32766, 32767};
        List<VmInstruction> instructions = new ArrayList<>();
        List<Integer> expectedComparisonValues = new ArrayList<>();
        List<Integer> observedRamAddresses = new ArrayList<>();
        for (int left : signedBoundaryOperands) {
            for (int right : signedBoundaryOperands) {
                pushSigned(instructions, left);
                pushSigned(instructions, right);
                instructions.add(new VmInstruction.Arithmetic(command));
                boolean comparison = switch (command) {
                    case EQ -> left == right;
                    case LT -> left < right;
                    case GT -> left > right;
                    default -> throw new AssertionError(command);
                };
                expectedComparisonValues.add(comparison ? -1 : 0);
                observedRamAddresses.add(256 + observedRamAddresses.size());
            }
        }
        RenderedVmModule module = VmModuleTestFactory.renderModule("One", instructions.toArray(VmInstruction[]::new));

        // Act
        List<Integer> observedRamValues = hackProgramTestRunner.runAssembly(
                directory,
                translate(List.of(module), false).text() + "\n" + halt(),
                Map.of(0, 256),
                observedRamAddresses,
                10000);

        // Assert
        assertThat(observedRamValues).containsExactlyElementsOf(expectedComparisonValues);
    }

    @Test
    @DisplayName("Conditional jumps consume their value and statics remain separate across modules")
    void executesBranchesAndModuleStatics() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        RenderedVmModule first = VmModuleTestFactory.renderModule(
                "One",
                new VmInstruction.Push(VmSegment.CONSTANT, 11),
                new VmInstruction.Pop(VmSegment.STATIC, 0),
                new VmInstruction.Push(VmSegment.CONSTANT, 0),
                new VmInstruction.IfGoto("BAD"),
                new VmInstruction.Push(VmSegment.CONSTANT, 1),
                new VmInstruction.IfGoto("GOOD"),
                new VmInstruction.Label("BAD"),
                new VmInstruction.Goto("BAD"),
                new VmInstruction.Label("GOOD"));
        RenderedVmModule second = VmModuleTestFactory.renderModule(
                "Two",
                new VmInstruction.Push(VmSegment.CONSTANT, 22),
                new VmInstruction.Pop(VmSegment.STATIC, 0),
                new VmInstruction.Push(VmSegment.STATIC, 0));

        // Act
        List<Integer> observedRamValues = hackProgramTestRunner.runAssembly(
                directory,
                translate(List.of(first, second), false).text() + "\n" + halt(),
                Map.of(0, 256),
                List.of(0, 256, 16, 17),
                3000);

        // Assert
        assertThat(observedRamValues).containsExactly(257, 22, 11, 22);
    }

    @Test
    @DisplayName("Recursive calls restore callers and initialize zero and multiple local variables")
    void executesRecursiveCalls() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.loadProgramSources(
                "cpu-runtime/call-frames", "Sys.jack", "Calc.jack", "Memory.jack");
        List<RenderedVmModule> vmModules =
                CompilerTestFactory.compileVm(sources).vmModules();
        String assembly = translate(vmModules, true).text();

        // Act
        List<Integer> observedRamValues = hackProgramTestRunner.runAssembly(
                directory, assembly, Map.of(1, 111, 2, 222, 3, 333, 4, 444), List.of(0, 1, 2, 3, 4, 8000), 30000);

        // Assert
        assertThat(observedRamValues).containsExactly(257, 111, 222, 333, 444, 21);
    }

    /**
     * Represents negative test operands using valid VM commands, including the minimum signed word.
     */
    private void pushSigned(List<VmInstruction> instructions, int value) {
        instructions.add(new VmInstruction.Push(VmSegment.CONSTANT, value < 0 ? -value - 1 : value));
        if (value < 0) {
            instructions.add(new VmInstruction.Arithmetic(VmArithmeticCommand.NOT));
        }
    }

    /** Uses the production mappings and compiler with no test translation implementation. */
    private RenderedHackProgram translate(List<RenderedVmModule> modules, boolean includeBootstrap) {
        HackCompilerService compiler = new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
        VmProgram program = new VmProgram(modules, List.of());
        List<RenderedVmModule> orderedModules = new ArrayList<>();
        if (includeBootstrap) {
            VmBootstrapService bootstrapService = new VmBootstrapService(new VmTextRenderingService());
            VmBootstrap startup = bootstrapService.createVmBootstrap(program, CompilationObserver.NONE);
            orderedModules.add(startup.module());
        }
        orderedModules.addAll(program.modules());
        return compiler.compile(
                orderedModules,
                includeBootstrap,
                new ClasspathVmHackMappingSource().loadMappings(),
                CompilationObserver.NONE);
    }

    /** Stops standalone snippets before the emulator advances into unused ROM. */
    private String halt() {
        return "(TEST_HALT)\n@TEST_HALT\n0;JMP\n";
    }
}
