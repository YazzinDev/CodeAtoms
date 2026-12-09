package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import static dev.yazzin.backend.support.runtime.OfficialAssemblerAssertions.assertMatchesOfficialAssembler;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmSegment;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackTextRenderingService;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Bitwise comparison with the official Hack assembler")
class OfficialAssemblerComparisonTest {
    private final BinaryCompilerService binaryCompilerService =
            new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());

    @TempDir
    Path directory;

    @ParameterizedTest(name = "{0}.asm")
    @ValueSource(strings = {"Add", "Max", "MaxL", "Rect", "RectL", "Pong", "PongL"})
    @DisplayName("Every Project 6 machine word matches the official assembler")
    void matchesProject6(String program) throws Exception {
        // Arrange
        String assembly = readLfText("/nand2tetris-project06/" + program + ".asm");
        HackInstructionParser parser = new HackInstructionParser();
        List<HackInstruction> instructions = assembly.lines()
                .map(line -> line.split("//", 2)[0].replaceAll("\\s+", ""))
                .filter(line -> !line.isEmpty())
                .map(parser::parse)
                .toList();

        // Act
        String binary = compileBinary(new RenderedHackProgram(instructions, assembly, false));

        // Assert
        assertMatchesOfficialAssembler(directory, assembly, binary);
    }

    @Test
    @DisplayName("Generated Hack instructions match the official assembler with a single VM mapping")
    void matchesGeneratedMapping() throws Exception {
        // Arrange
        HackCompilerService hackCompilerService =
                new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
        VmModule module = new VmModule("Main", List.of(new VmInstruction.Push(VmSegment.CONSTANT, 42)));
        VmHackMapping mapping = new VmHackMapping(
                "push constant {number}", List.of("@{number}", "D=A", "@SP", "A=M", "M=D", "@SP", "M=M+1"));

        // Act
        RenderedHackProgram assembly = hackCompilerService.compileMapping(module, mapping);
        String binary = compileBinary(assembly);

        // Assert
        assertMatchesOfficialAssembler(directory, assembly.text(), binary);
    }

    private String compileBinary(RenderedHackProgram assembly) {
        BinaryCompilationResult result = binaryCompilerService.compile(assembly, CompilationObserver.NONE);
        assertThat(result).isInstanceOf(BinaryCompilationResult.Success.class);
        return ((BinaryCompilationResult.Success) result).binaryProgram().text();
    }
}
