package dev.yazzin.backend.domain.compiler.vm;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.VmProgram;
import dev.yazzin.backend.domain.service.vm.VmProgramAssemblyService;
import dev.yazzin.backend.infrastructure.os.OsVmModuleLoader;
import dev.yazzin.backend.support.compiler.AstAndVmTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import dev.yazzin.backend.support.runtime.VmProgramTestRunner;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;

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
