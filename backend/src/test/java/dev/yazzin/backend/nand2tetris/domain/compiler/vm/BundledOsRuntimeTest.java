package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.expectedRamValues;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmProgram;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmProgramAssemblyService;
import dev.yazzin.backend.nand2tetris.infrastructure.os.OsVmModuleLoader;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.AstAndVmTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import dev.yazzin.backend.support.runtime.EmulatorProcess;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import dev.yazzin.backend.support.runtime.VmProgramTestRunner;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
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

@Tag("vm-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Bundled semester OS execution with its real Sys.init")
class BundledOsRuntimeTest {
    @TempDir
    Path directory;

    @Test
    @DisplayName("Math initializes after Memory and computes signed 16-bit results")
    void arithmetic() throws Exception {
        // Arrange
        VmProgram program = compileProgramWithBundledOs("Arithmetic");

        // Act
        VmExecutionResult vmExecutionResult = executeBundledProgram(program, 8);

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(42);
        assertThat(vmExecutionResult.observedRamValues()).containsExactly(-42, 14, 181, -32768, -16384, -14, 1, 12);
    }

    @Test
    @DisplayName("Arrays reuse released blocks and strings parse, format and release their storage")
    void objects() throws Exception {
        // Arrange
        VmProgram program = compileProgramWithBundledOs("Objects");

        // Act
        VmExecutionResult vmExecutionResult = executeBundledProgram(program, 7);

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(42);
        assertThat(vmExecutionResult.observedRamValues()).containsExactly(18, -1, -123, 6, 51, -32768, -1);
    }

    @Test
    @DisplayName("A zero-sized allocation displays ERR5 and halts before returning to Main")
    void rejectsZeroSizedAllocation() throws Exception {
        // Arrange
        VmProgram program = compileProgramWithBundledOs("invalid-allocation/Main");
        for (RenderedVmModule programModule : program.modules()) {
            Files.writeString(directory.resolve(programModule.module().moduleName() + ".vm"), programModule.text());
        }
        List<Integer> expectedRamWords =
                new ArrayList<>(expectedRamValues("/bundled-os/invalid-allocation/screen.expected.txt"));
        expectedRamWords.add(0);
        List<Integer> observedRamAddresses = new ArrayList<>();
        for (int pixelRow = 0; pixelRow < 11; pixelRow++) {
            observedRamAddresses.add(16384 + pixelRow * 32);
            observedRamAddresses.add(16385 + pixelRow * 32);
        }
        observedRamAddresses.add(8000);

        // Act
        List<Integer> actualRamWords =
                EmulatorProcess.runVmProgram(directory, Map.of(), observedRamAddresses, 1_000_000);

        // Assert
        assertThat(actualRamWords).containsExactlyElementsOf(expectedRamWords);
    }

    @ParameterizedTest
    @CsvSource({"65, 12, -1, -1", "128, 0, -256, -1", "129, 0, -1, 255"})
    @DisplayName("Keyboard.readChar waits for release and echoes characters, newline and backspace")
    void echoesKeyboardInput(
            int characterCode, int expectedFirstScreenWord, int expectedNextRowWord, int expectedLastScreenWord)
            throws Exception {
        // Arrange
        Map<Integer, Integer> initialScreenWords = Map.of(16384, -1, 16736, -1, 24159, -1);
        List<Integer> observedRamAddresses = List.of(16384, 16736, 24159, 8981);
        List<Integer> keyStates = List.of(0, characterCode, characterCode, 66, 0);

        // Act
        VmExecutionResult vmExecutionResult = new VmProgramTestRunner()
                .runFunction(
                        directory,
                        List.of(),
                        "Keyboard.readChar",
                        List.of(),
                        initialScreenWords,
                        observedRamAddresses,
                        List.of(),
                        keyStates);

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(characterCode);
        assertThat(vmExecutionResult.observedRamValues())
                .containsExactly(expectedFirstScreenWord, expectedNextRowWord, expectedLastScreenWord, 5);
    }

    @Test
    @DisplayName("Screen, font output, keyboard reads and Sys.wait run with only the bundled OS")
    void devices() throws Exception {
        // Arrange
        VmProgram program = compileProgramWithBundledOs("Devices");

        // Act
        VmExecutionResult vmExecutionResult = executeBundledProgram(program, 6);

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(42);
        assertThat(vmExecutionResult.observedRamValues()).containsExactly(-32768, 0, -1, -1, 12, 0);
    }

    @Test
    @DisplayName("Every font character fills both screen bytes and clears the next cursor cell")
    void rendersEveryCharacter() throws Exception {
        // Arrange
        VmProgram program = compileProgramWithBundledOs("character-output/Main");
        List<Integer> expectedScreenWords =
                new ArrayList<>(expectedRamValues("/bundled-os/character-output/screen.expected.txt"));
        expectedScreenWords.add(-256);
        List<Integer> observedScreenAddresses = IntStream.range(16384, 16384 + expectedScreenWords.size())
                .boxed()
                .toList();

        // Act
        VmExecutionResult vmExecutionResult =
                new VmProgramTestRunner().runCompleteProgram(directory, program.modules(), observedScreenAddresses);

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(42);
        assertThat(vmExecutionResult.observedRamValues()).containsExactlyElementsOf(expectedScreenWords);
    }

    @Test
    @DisplayName("Cursor movement erases the destination and wraps at line and screen boundaries")
    void movesCursorAndWrapsOutput() throws Exception {
        // Arrange
        VmProgram program = compileProgramWithBundledOs("cursor-output/Main");

        // Act
        VmExecutionResult vmExecutionResult = executeBundledProgram(program, 12);

        // Assert
        assertThat(vmExecutionResult.returnValue()).isEqualTo(42);
        assertThat(vmExecutionResult.observedRamValues())
                .containsExactly(12, -256, 31, 0, -256, 31, -256, 255, 8191, 255, 8191, -256);
    }

    @Test
    @DisplayName("The real OS initialization calls the project replacement of Array.new")
    void projectClassReplacesLibrary() throws Exception {
        // Arrange
        VmProgram program = compileProgramWithBundledOs("Arithmetic", "ArrayReplacement");

        // Act
        VmExecutionResult vmExecutionResult = executeBundledProgram(program, 9);

        // Assert
        assertThat(program.libraryModules())
                .noneMatch(module -> module.module().moduleName().equals("Array"));
        assertThat(vmExecutionResult.returnValue()).isEqualTo(42);
        assertThat(vmExecutionResult.observedRamValues()).containsExactly(-42, 14, 181, -32768, -16384, -14, 1, 12, 99);
    }

    /** Compiles project files, then selects the production OS resources with class replacement. */
    private VmProgram compileProgramWithBundledOs(String... fixtures) throws Exception {
        List<SourceDocument> sources = new ArrayList<>();
        for (String fixture : fixtures) {
            String text = readLfText("/bundled-os/" + fixture + ".jack");
            sources.add(new SourceDocument(fixture + ".jack", text));
        }
        AstAndVmTestProgram compilation = CompilerTestFactory.compileVm(sources);
        VmProgramAssemblyService assembly = new VmProgramAssemblyService(new OsVmModuleLoader().loadModules());
        return assembly.assembleVmProgram(compilation.vmModules());
    }

    /** Observes fixed result cells written by Main after the real OS initialization. */
    private VmExecutionResult executeBundledProgram(VmProgram program, int observedRamValueCount) throws Exception {
        List<Integer> observedRamAddresses =
                IntStream.range(8000, 8000 + observedRamValueCount).boxed().toList();
        return new VmProgramTestRunner().runCompleteProgram(directory, program.modules(), observedRamAddresses);
    }
}
