package dev.yazzin.backend.domain.compiler.hack;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.*;
import dev.yazzin.backend.domain.model.compiler.vm.PreparedVmProgram;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.domain.service.binary.BinaryTextRenderingService;
import dev.yazzin.backend.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.domain.service.hack.HackTextRenderingService;
import dev.yazzin.backend.domain.service.vm.*;
import dev.yazzin.backend.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.infrastructure.os.OsVmModuleLoader;
import dev.yazzin.backend.support.compiler.CompiledTestProgram;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

@Tag("hack-runtime")
@DisplayName("Generated binary runs directly on the Nand2Tetris desktop CPU emulator")
class HackBinaryRuntimeTest {
    @TempDir
    Path directory;

    private final OfficialHackRuntime runtime = new OfficialHackRuntime();
    private final BinaryCompilerService assembler =
            new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());

    @Test
    @DisplayName("Binary output executes calls, recursion, module statics and bundled OS arithmetic")
    void executesCompleteJackProgram() throws Exception {
        //Arrange
        CompiledTestProgram compilation = HackTestPrograms.jack("""
        class Main {
          static int saved;
          function void main() {
            let saved = 9;
            do Memory.poke(8000, Helper.value());
            do Memory.poke(8001, saved);
            do Memory.poke(8002, Helper.sum(4));
            return;
          }
        }
        """, """
        class Helper {
          static int saved;
          function int value() {
            let saved = 6 * 7;
            return saved + Math.sqrt(81);
          }
          function int sum(int n) {
            if (n < 1) { return 0; }
            return n + Helper.sum(n - 1);
          }
        }
        """);
        VmProgramPreparationService preparation = new VmProgramPreparationService(
                new VmProgramAssemblyService(new OsVmModuleLoader().loadModules()),
                new VmLibrarySelectionService(),
                new VmTextRenderingService(),
                new VmBootstrapService(new VmTextRenderingService()));
        PreparedVmProgram prepared =
                preparation.prepareVmProgram(compilation.classes(), compilation.vmModules(), CompilationObserver.NONE);
        HackCompilerService service = new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
        RenderedHackProgram assembly = service.compile(
                prepared.modules(),
                prepared.initializeStack(),
                new ClasspathVmHackMappingSource().loadMappings(),
                List.of(),
                CompilationObserver.NONE);
        RenderedBinaryProgram binary = assembler.compile(assembly, CompilationObserver.NONE);

        //Act
        List<Integer> result =
                runtime.runBinary(directory, binary.text(), Map.of(), List.of(8000, 8001, 8002), 2000000);

        //Assert
        assertThat(result).containsExactly(51, 9, 10);
    }

    @Test
    @DisplayName("Assembled forward jumps and simultaneous A and M writes follow CPU semantics")
    void executesAddressChangesAndJumps() throws Exception {
        //Arrange
        List<HackInstruction> instructions = List.of(
                new HackInstruction.Address("END"),
                new HackInstruction.Compute("", "0", "JMP"),
                new HackInstruction.Address("100"),
                new HackInstruction.Compute("M", "-1", ""),
                new HackInstruction.Label("END"),
                new HackInstruction.Address("123"),
                new HackInstruction.Compute("D", "A", ""),
                new HackInstruction.Address("100"),
                new HackInstruction.Compute("AM", "D", ""),
                new HackInstruction.Compute("M", "1", ""),
                new HackInstruction.Label("HALT"),
                new HackInstruction.Address("HALT"),
                new HackInstruction.Compute("", "0", "JMP"));
        HackBlock block = new HackBlock(instructions);
        RenderedHackProgram assembly = new RenderedHackProgram(List.of(block), "", false);
        RenderedBinaryProgram binary = assembler.compile(assembly, CompilationObserver.NONE);

        //Act
        List<Integer> result = runtime.runBinary(directory, binary.text(), Map.of(), List.of(100, 123), 100);

        //Assert
        assertThat(result).containsExactly(123, 1);
    }
}
