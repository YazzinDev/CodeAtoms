package dev.yazzin.backend.nand2tetris.domain.compiler.binary;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.*;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Typed Hack assembly to 16-bit machine instructions")
class BinaryCompilerTest {
    private final BinaryCompilerService compiler =
            new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());

    @ParameterizedTest
    @CsvSource({"0,0000000000000000", "1,0000000000000001", "32767,0111111111111111"})
    @DisplayName("A instructions encode the full 15-bit address with a zero prefix")
    void encodesAddresses(String address, String expected) {
        // Arrange
        RenderedHackProgram program = program(List.of(new HackInstruction.Address(address)));

        // Act
        RenderedBinaryProgram binary = successfulBinary(compiler.compile(program, CompilationObserver.NONE));

        // Assert
        assertThat(binary.text()).isEqualTo(expected);
    }

    @ParameterizedTest
    @CsvSource({
        "0,1110101010000000",
        "1,1110111111000000",
        "-1,1110111010000000",
        "D,1110001100000000",
        "A,1110110000000000",
        "M,1111110000000000",
        "!D,1110001101000000",
        "!A,1110110001000000",
        "!M,1111110001000000",
        "-D,1110001111000000",
        "-A,1110110011000000",
        "-M,1111110011000000",
        "D+1,1110011111000000",
        "A+1,1110110111000000",
        "M+1,1111110111000000",
        "D-1,1110001110000000",
        "A-1,1110110010000000",
        "M-1,1111110010000000",
        "D+A,1110000010000000",
        "D+M,1111000010000000",
        "D-A,1110010011000000",
        "D-M,1111010011000000",
        "A-D,1110000111000000",
        "M-D,1111000111000000",
        "D&A,1110000000000000",
        "D&M,1111000000000000",
        "D|A,1110010101000000",
        "D|M,1111010101000000"
    })
    @DisplayName("Every Hack computation has its independently specified complete machine word")
    void encodesComputations(String computation, String expected) {
        // Arrange
        RenderedHackProgram program = program(List.of(new HackInstruction.Compute("", computation, "")));

        // Act
        RenderedBinaryProgram binary = successfulBinary(compiler.compile(program, CompilationObserver.NONE));

        // Assert
        assertThat(binary.text()).isEqualTo(expected);
    }

    @ParameterizedTest
    @CsvSource({"'',000", "M,001", "D,010", "MD,011", "A,100", "AM,101", "AD,110", "AMD,111"})
    @DisplayName("Destination fields select the expected A, D and M registers")
    void encodesDestinations(String destination, String expected) {
        // Arrange
        RenderedHackProgram program = program(List.of(new HackInstruction.Compute(destination, "0", "")));

        // Act
        RenderedBinaryProgram binary = successfulBinary(compiler.compile(program, CompilationObserver.NONE));

        // Assert
        assertThat(binary.text()).isEqualTo("1110101010" + expected + "000");
    }

    @ParameterizedTest
    @CsvSource({"'',000", "JGT,001", "JEQ,010", "JGE,011", "JLT,100", "JNE,101", "JLE,110", "JMP,111"})
    @DisplayName("Jump fields preserve the signed comparison condition")
    void encodesJumps(String jump, String expected) {
        // Arrange
        RenderedHackProgram program = program(List.of(new HackInstruction.Compute("", "0", jump)));

        // Act
        RenderedBinaryProgram binary = successfulBinary(compiler.compile(program, CompilationObserver.NONE));

        // Assert
        assertThat(binary.text()).isEqualTo("1110101010000" + expected);
    }

    @Test
    @DisplayName("Forward labels skip declarations and RAM symbols receive stable first-use addresses")
    void resolvesLabelsAndVariables() {
        // Arrange
        List<HackInstruction> instructions = List.of(
                new HackInstruction.Address("END"), new HackInstruction.Compute("", "0", "JMP"),
                new HackInstruction.Label("START"), new HackInstruction.Address("Main.0"),
                new HackInstruction.Address("Helper.0"), new HackInstruction.Label("END"),
                new HackInstruction.Label("ALIAS"), new HackInstruction.Address("Main.0"),
                new HackInstruction.Address("START"), new HackInstruction.Address("ALIAS"));

        // Act
        RenderedBinaryProgram binary =
                successfulBinary(compiler.compile(program(instructions), CompilationObserver.NONE));

        // Assert
        assertThat(binary.instructions())
                .extracting(BinaryInstruction::value)
                .containsExactly(4, 0b1110101010000111, 16, 17, 16, 2, 4);
        assertThat(binary.variableAddresses()).containsExactlyInAnyOrderEntriesOf(Map.of("Main.0", 16, "Helper.0", 17));
        assertThat(binary.labelAddresses())
                .containsExactlyInAnyOrderEntriesOf(Map.of("START", 2, "END", 4, "ALIAS", 4));
    }

    @Test
    @DisplayName("Predefined symbols retain their fixed RAM addresses without using variable slots")
    void resolvesPredefinedAddresses() {
        // Arrange
        List<HackInstruction> instructions = new ArrayList<>();
        for (String name : List.of("SP", "LCL", "ARG", "THIS", "THAT", "SCREEN", "KBD")) {
            instructions.add(new HackInstruction.Address(name));
        }
        for (int register = 0; register < 16; register++) {
            instructions.add(new HackInstruction.Address("R" + register));
        }
        instructions.add(new HackInstruction.Address("Main.0"));

        // Act
        RenderedBinaryProgram binary =
                successfulBinary(compiler.compile(program(instructions), CompilationObserver.NONE));

        // Assert
        assertThat(binary.instructions())
                .extracting(BinaryInstruction::value)
                .containsExactly(0, 1, 2, 3, 4, 16384, 24576, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16);
        assertThat(binary.variableAddresses()).containsExactlyInAnyOrderEntriesOf(Map.of("Main.0", 16));
        assertThat(binary.labelAddresses()).isEmpty();
    }

    @Test
    @DisplayName("Equal instruction values retain distinct source objects and 16-character ranges")
    void observesInstructionIdentity() {
        // Arrange
        HackInstruction first = new HackInstruction.Address("0");
        HackInstruction second = new HackInstruction.Address("0");
        List<HackInstruction> causes = new ArrayList<>();
        List<BinaryInstruction> emitted = new ArrayList<>();
        Map<BinaryInstruction, SourceSpan> spans = new IdentityHashMap<>();
        CompilationObserver observer = new CompilationObserver() {
            @Override
            public void binaryInstructionEmitted(HackInstruction cause, BinaryInstruction instruction) {
                causes.add(cause);
                emitted.add(instruction);
            }

            @Override
            public void binaryInstructionRendered(BinaryInstruction instruction, SourceSpan span) {
                spans.put(instruction, span);
            }
        };

        // Act
        RenderedBinaryProgram binary = successfulBinary(
                compiler.compile(program(List.of(first, new HackInstruction.Label("END"), second)), observer));

        RenderedBinaryProgram unobserved = successfulBinary(compiler.compile(
                program(List.of(first, new HackInstruction.Label("END"), second)), CompilationObserver.NONE));

        // Assert
        assertThat(causes).hasSize(2);
        assertThat(causes.getFirst()).isSameAs(first);
        assertThat(causes.getLast()).isSameAs(second);
        assertThat(emitted.getFirst()).isNotSameAs(emitted.getLast()).isEqualTo(emitted.getLast());
        assertThat(binary.instructions().getFirst()).isSameAs(emitted.getFirst());
        assertThat(spans.get(emitted.getFirst())).isEqualTo(new SourceSpan(0, 15));
        assertThat(spans.get(emitted.getLast())).isEqualTo(new SourceSpan(17, 32));
        assertThat(binary).isEqualTo(unobserved);
    }

    @Test
    @DisplayName("Labels map to the next emitted instruction object, including labels sharing one address")
    void observesLabelTargets() {
        // Arrange
        List<HackInstruction.Label> observedLabels = new ArrayList<>();
        List<BinaryInstruction> targetInstructions = new ArrayList<>();
        CompilationObserver observer = new CompilationObserver() {
            @Override
            public void binaryLabelTargetResolved(HackInstruction.Label label, BinaryInstruction targetInstruction) {
                observedLabels.add(label);
                targetInstructions.add(targetInstruction);
            }
        };
        HackInstruction.Label startLabel = new HackInstruction.Label("START");
        HackInstruction.Label aliasLabel = new HackInstruction.Label("ALIAS");
        HackInstruction.Label nextLabel = new HackInstruction.Label("NEXT");
        HackInstruction.Label endLabel = new HackInstruction.Label("END");

        // Act
        RenderedBinaryProgram binary = successfulBinary(compiler.compile(
                program(List.of(
                        startLabel,
                        aliasLabel,
                        new HackInstruction.Address("0"),
                        nextLabel,
                        new HackInstruction.Address("0"),
                        endLabel)),
                observer));

        // Assert
        assertThat(observedLabels).containsExactly(startLabel, aliasLabel, nextLabel);
        assertThat(targetInstructions).hasSize(3);
        assertThat(targetInstructions.get(0)).isSameAs(binary.instructions().getFirst());
        assertThat(targetInstructions.get(1)).isSameAs(binary.instructions().getFirst());
        assertThat(targetInstructions.get(2)).isSameAs(binary.instructions().getLast());
        assertThat(binary.text()).isEqualTo("0000000000000000\n0000000000000000");
    }

    @Test
    @DisplayName("Label-only assembly produces an empty binary document")
    void rendersNoWordForLabels() {
        // Arrange
        RenderedHackProgram labels = program(List.of(new HackInstruction.Label("EMPTY")));

        // Act
        RenderedBinaryProgram binary = successfulBinary(compiler.compile(labels, CompilationObserver.NONE));

        // Assert
        assertThat(binary.instructions()).isEmpty();
        assertThat(binary.text()).isEmpty();
    }

    @Test
    @DisplayName("A label beyond the last ROM address leaves binary output unavailable")
    void omitsBinaryForUnaddressableLabel() {
        // Arrange
        List<HackInstruction> instructions = new ArrayList<>();
        for (int index = 0; index < 32768; index++) {
            instructions.add(new HackInstruction.Address("0"));
        }
        instructions.add(new HackInstruction.Label("OUTSIDE"));

        // Act
        BinaryCompilationResult binary = compiler.compile(program(instructions), CompilationObserver.NONE);

        // Assert
        assertThat(binary).isInstanceOf(BinaryCompilationResult.RomLimitExceeded.class);
    }

    @Test
    @DisplayName("Every assembly call starts variable allocation at RAM 16")
    void isolatesSymbolTables() {
        // Arrange
        RenderedHackProgram first =
                program(List.of(new HackInstruction.Address("first"), new HackInstruction.Address("second")));
        RenderedHackProgram second = program(List.of(new HackInstruction.Address("second")));

        // Act
        compiler.compile(first, CompilationObserver.NONE);
        RenderedBinaryProgram binary = successfulBinary(compiler.compile(second, CompilationObserver.NONE));

        // Assert
        assertThat(binary.instructions()).extracting(BinaryInstruction::value).containsExactly(16);
    }

    @Test
    @DisplayName("A full 32768-word ROM is accepted and one extra word is rejected")
    void checksRomCapacity() {
        // Arrange
        List<HackInstruction> full = new ArrayList<>();
        for (int index = 0; index < 32767; index++) {
            full.add(new HackInstruction.Address("0"));
        }
        full.add(new HackInstruction.Label("LAST"));
        full.add(new HackInstruction.Address("LAST"));
        List<HackInstruction> overflow = new ArrayList<>(full);
        overflow.add(new HackInstruction.Address("0"));

        // Act
        RenderedBinaryProgram binary = successfulBinary(compiler.compile(program(full), CompilationObserver.NONE));

        BinaryCompilationResult overflowBinary = compiler.compile(program(overflow), CompilationObserver.NONE);

        // Assert
        assertThat(binary.instructions()).hasSize(32768);
        assertThat(binary.instructions().getLast().value()).isEqualTo(32767);
        assertThat(overflowBinary).isInstanceOf(BinaryCompilationResult.RomLimitExceeded.class);
    }

    @Test
    @DisplayName("An oversized program still reports duplicate labels and emits no partial binary")
    void checksSymbolsWhenRomIsExceeded() {
        List<HackInstruction> instructions = new ArrayList<>();
        for (int index = 0; index < 32769; index++) {
            instructions.add(new HackInstruction.Address("0"));
        }
        List<BinaryInstruction> emitted = new ArrayList<>();
        CompilationObserver observer = new CompilationObserver() {
            @Override
            public void binaryInstructionEmitted(HackInstruction cause, BinaryInstruction instruction) {
                emitted.add(instruction);
            }
        };
        assertThat(compiler.compile(program(instructions), observer))
                .isInstanceOf(BinaryCompilationResult.RomLimitExceeded.class);
        assertThat(emitted).isEmpty();

        instructions.add(new HackInstruction.Label("END"));
        instructions.add(new HackInstruction.Label("END"));
        Throwable failure = catchThrowable(() -> compiler.compile(program(instructions), observer));

        assertThat(failure).isInstanceOf(HackAssemblyException.class).hasMessageContaining("END");
        assertThat(emitted).isEmpty();
    }

    @Test
    @DisplayName("An oversized program returns no binary without allocating RAM variables")
    void skipsRamAllocationWhenRomIsExceeded() {
        List<HackInstruction> instructions = new ArrayList<>();
        for (int index = 0; index < 16369; index++) {
            instructions.add(new HackInstruction.Address("value" + index));
        }
        while (instructions.size() <= 32768) {
            instructions.add(new HackInstruction.Address("0"));
        }

        BinaryCompilationResult binary = compiler.compile(program(instructions), CompilationObserver.NONE);

        assertThat(binary).isInstanceOf(BinaryCompilationResult.RomLimitExceeded.class);
    }

    @Test
    @DisplayName("Labels cannot redefine registers or another label")
    void rejectsDuplicateLabels() {
        // Arrange
        RenderedHackProgram duplicate =
                program(List.of(new HackInstruction.Label("END"), new HackInstruction.Label("END")));
        RenderedHackProgram reserved = program(List.of(new HackInstruction.Label("SP")));

        // Act
        Throwable duplicateFailure = catchThrowable(() -> compiler.compile(duplicate, CompilationObserver.NONE));
        Throwable reservedFailure = catchThrowable(() -> compiler.compile(reserved, CompilationObserver.NONE));

        // Assert
        assertThat(duplicateFailure).isInstanceOf(HackAssemblyException.class).hasMessageContaining("END");
        assertThat(reservedFailure).isInstanceOf(HackAssemblyException.class).hasMessageContaining("SP");
    }

    @Test
    @DisplayName("Automatic RAM variables stop before the screen memory")
    void checksVariableCapacity() {
        // Arrange
        List<HackInstruction> instructions = IntStream.range(0, 16369)
                .mapToObj(index -> (HackInstruction) new HackInstruction.Address("value" + index))
                .toList();

        // Act
        RenderedBinaryProgram full =
                successfulBinary(compiler.compile(program(instructions.subList(0, 16368)), CompilationObserver.NONE));

        Throwable ramOverflowFailure =
                catchThrowable(() -> compiler.compile(program(instructions), CompilationObserver.NONE));

        // Assert
        assertThat(full.instructions().getLast().value()).isEqualTo(16383);
        assertThat(ramOverflowFailure).isInstanceOf(HackAssemblyException.class).hasMessageContaining("RAM");
    }

    /** Extracts the rendered binary after checking that compilation succeeded. */
    private RenderedBinaryProgram successfulBinary(BinaryCompilationResult result) {
        assertThat(result).isInstanceOf(BinaryCompilationResult.Success.class);
        return ((BinaryCompilationResult.Success) result).binaryProgram();
    }

    /** Supplies typed assembly without parsing text produced by the same compiler. */
    private RenderedHackProgram program(List<HackInstruction> instructions) {
        return new RenderedHackProgram(instructions, "", false);
    }
}
