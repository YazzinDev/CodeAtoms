package dev.yazzin.backend.domain.compiler.hack;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.compiler.hack.HackInstruction;
import dev.yazzin.backend.domain.model.compiler.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.compiler.vm.*;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.domain.service.hack.HackTextRenderingService;
import dev.yazzin.backend.domain.service.vm.VmBootstrapService;
import dev.yazzin.backend.domain.service.vm.VmLibrarySelectionService;
import dev.yazzin.backend.domain.service.vm.VmProgramAssemblyService;
import dev.yazzin.backend.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.infrastructure.os.OsVmModuleLoader;
import dev.yazzin.backend.support.compiler.CompiledTestProgram;
import java.nio.file.Path;
import java.util.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

@Tag("hack-runtime")
@DisplayName("Production VM mappings executed by the Nand2Tetris desktop CPU emulator")
class VmHackRuntimeTest {
    @TempDir
    Path directory;

    private final OfficialHackRuntime runtime = new OfficialHackRuntime();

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
    void executesMemoryVariants(VmSegment segment, int index, int address) throws Exception {
        //Arrange
        RenderedVmModule module = HackTestPrograms.module(
                "One",
                new VmInstruction.Push(VmSegment.CONSTANT, 1234),
                new VmInstruction.Pop(segment, index),
                new VmInstruction.Push(segment, index));
        Map<Integer, Integer> memory = Map.of(0, 256, 1, 300, 2, 400, 3, 3000, 4, 3010);
        String assembly = translate(List.of(module), false).text() + "\n" + halt();

        //Act
        List<Integer> result = runtime.run(directory, assembly, memory, List.of(0, 256, address), 2000);

        //Assert
        assertThat(result).containsExactly(257, 1234, 1234);
    }

    @ParameterizedTest
    @CsvSource({"ADD,7,3,10", "SUB,7,3,4", "AND,6,3,2", "OR,6,3,7", "NEG,7,0,-7", "NOT,7,0,-8"})
    @DisplayName("Arithmetic leaves one correct result on the stack")
    void executesArithmetic(VmArithmeticCommand command, int left, int right, int expected) throws Exception {
        //Arrange
        boolean unary = command == VmArithmeticCommand.NEG || command == VmArithmeticCommand.NOT;
        RenderedVmModule module = HackTestPrograms.module("One", new VmInstruction.Arithmetic(command));
        Map<Integer, Integer> memory = Map.of(0, unary ? 257 : 258, 256, left, 257, right);

        //Act
        List<Integer> result = runtime.run(
                directory, translate(List.of(module), false).text() + "\n" + halt(), memory, List.of(0, 256), 2000);

        //Assert
        assertThat(result).containsExactly(257, expected);
    }

    @ParameterizedTest
    @EnumSource(
            value = VmArithmeticCommand.class,
            names = {"EQ", "LT", "GT"})
    @DisplayName("Comparisons handle every pair of signed boundary values without overflow")
    void executesSignedComparisons(VmArithmeticCommand command) throws Exception {
        //Arrange
        int[] values = {-32768, -32767, -1, 0, 1, 32766, 32767};
        List<VmInstruction> instructions = new ArrayList<>();
        List<Integer> expected = new ArrayList<>();
        List<Integer> addresses = new ArrayList<>();
        for (int left : values) {
            for (int right : values) {
                pushSigned(instructions, left);
                pushSigned(instructions, right);
                instructions.add(new VmInstruction.Arithmetic(command));
                boolean comparison = switch (command) {
                    case EQ -> left == right;
                    case LT -> left < right;
                    case GT -> left > right;
                    default -> throw new AssertionError(command);
                };
                expected.add(comparison ? -1 : 0);
                addresses.add(256 + addresses.size());
            }
        }
        RenderedVmModule module = HackTestPrograms.module("One", instructions.toArray(VmInstruction[]::new));

        //Act
        List<Integer> result = runtime.run(
                directory, translate(List.of(module), false).text() + "\n" + halt(), Map.of(0, 256), addresses, 10000);

        //Assert
        assertThat(result).containsExactlyElementsOf(expected);
    }

    @Test
    @DisplayName("Conditional jumps consume their value and statics remain separate across modules")
    void executesBranchesAndModuleStatics() throws Exception {
        //Arrange
        RenderedVmModule first = HackTestPrograms.module(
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
        RenderedVmModule second = HackTestPrograms.module(
                "Two",
                new VmInstruction.Push(VmSegment.CONSTANT, 22),
                new VmInstruction.Pop(VmSegment.STATIC, 0),
                new VmInstruction.Push(VmSegment.STATIC, 0));

        //Act
        List<Integer> result = runtime.run(
                directory,
                translate(List.of(first, second), false).text() + "\n" + halt(),
                Map.of(0, 256),
                List.of(0, 256, 16, 17),
                3000);

        //Assert
        assertThat(result).containsExactly(257, 22, 11, 22);
    }

    @Test
    @DisplayName("Recursive calls restore callers and initialize zero and multiple local variables")
    void executesRecursiveCalls() throws Exception {
        //Arrange
        CompiledTestProgram compilation = HackTestPrograms.jack("""
        class Sys {
          function void init() {
            var int result;
            let result = Calc.sum(5);
            do Memory.poke(8000, result + Calc.sum(3));
            return;
          }
        }
        """, """
        class Calc {
          function int sum(int n) {
            var int a, b;
            if (n = 0) { return a + b; }
            let a = n;
            let b = Calc.sum(n - 1);
            return a + b;
          }
        }
        """, """
        class Memory {
          function void poke(int address, int value) {
            var Array target;
            let target = address;
            let target[0] = value;
            return;
          }
        }
        """);
        String assembly = translate(compilation.vmModules(), true).text();

        //Act
        List<Integer> result = runtime.run(
                directory, assembly, Map.of(1, 111, 2, 222, 3, 333, 4, 444), List.of(0, 1, 2, 3, 4, 8000), 30000);

        //Assert
        assertThat(result).containsExactly(257, 111, 222, 333, 444, 21);
    }

    @Test
    @DisplayName("A complete JACK program starts through the bundled OS and calls another class")
    void executesJackWithBundledOs() throws Exception {
        //Arrange
        CompiledTestProgram compilation = HackTestPrograms.jack(
                "class Main { function void main() { do Memory.poke(8000, Helper.value()); return; } }",
                "class Helper { function int value() { return (6 * 7) + Math.sqrt(81); } }");
        VmProgram program = new VmProgramAssemblyService(new OsVmModuleLoader().loadModules())
                .assembleVmProgram(compilation.vmModules());
        List<VmModule> selectedModules = new VmLibrarySelectionService().selectRequiredLibraryFunctions(program, true);
        VmTextRenderingService renderer = new VmTextRenderingService();
        List<RenderedVmModule> renderedLibraries = selectedModules.stream()
                .map(module -> new RenderedVmModule(module, renderer.render(module)))
                .toList();
        program = new VmProgram(program.projectModules(), renderedLibraries);
        HackCompilerService compiler = new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
        VmBootstrapService bootstrapService = new VmBootstrapService(new VmTextRenderingService());
        VmBootstrap bootstrap = bootstrapService.createVmBootstrap(program, CompilationObserver.NONE);
        List<RenderedVmModule> orderedModules = new ArrayList<>();
        orderedModules.add(bootstrap.module());
        orderedModules.addAll(program.modules());
        RenderedHackProgram assembly = compiler.compile(
                orderedModules,
                true,
                new ClasspathVmHackMappingSource().loadMappings(),
                List.of(),
                CompilationObserver.NONE);
        long romWords = assembly.blocks().stream()
                .flatMap(block -> block.instructions().stream())
                .filter(instruction -> !(instruction instanceof HackInstruction.Label))
                .count();

        //Act
        List<Integer> result = runtime.run(directory, assembly.text(), Map.of(), List.of(8000), 2000000);

        //Assert
        assertThat(romWords).isLessThanOrEqualTo(32768);
        assertThat(result).containsExactly(51);
    }

    /**
     * Represents negative test operands using valid VM commands, including the minimum signed word.
     */
    private void pushSigned(List<VmInstruction> instructions, int value) {
        instructions.add(new VmInstruction.Push(VmSegment.CONSTANT, value < 0 ? -value - 1 : value));
        if (value < 0) instructions.add(new VmInstruction.Arithmetic(VmArithmeticCommand.NOT));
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
                List.of(),
                CompilationObserver.NONE);
    }

    /** Stops standalone snippets before the emulator advances into unused ROM. */
    private String halt() {
        return "(TEST_HALT)\n@TEST_HALT\n0;JMP\n";
    }
}
