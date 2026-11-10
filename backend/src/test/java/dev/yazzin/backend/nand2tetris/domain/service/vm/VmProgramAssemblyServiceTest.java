package dev.yazzin.backend.nand2tetris.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Project and OS VM module selection")
class VmProgramAssemblyServiceTest {
    @Test
    @DisplayName("A project class replaces its whole OS module without changing later runs")
    void replacesWholeClass() {
        // Arrange
        RenderedVmModule libraryMath = emptyModule("Math");
        RenderedVmModule libraryMemory = emptyModule("Memory");
        VmProgramAssemblyService assembly = new VmProgramAssemblyService(List.of(libraryMath, libraryMemory));
        RenderedVmModule projectMath =
                new RenderedVmModule(new VmModule("Math", List.of(new VmInstruction.Return())), "return\n");
        List<RenderedVmModule> project = new ArrayList<>(List.of(projectMath));

        // Act
        VmProgram program = assembly.assembleVmProgram(project);
        project.clear();
        VmProgram otherRun = assembly.assembleVmProgram(List.of());

        Throwable librariesMutationFailure =
                catchThrowable(() -> program.libraryModules().clear());

        // Assert
        assertThat(program.projectModules()).containsExactly(projectMath);
        assertThat(program.libraryModules()).containsExactly(libraryMemory);
        assertThat(program.modules()).containsExactly(projectMath, libraryMemory);
        assertThat(otherRun.libraryModules()).containsExactly(libraryMath, libraryMemory);
        assertThat(librariesMutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Project modules must have distinct class names")
    void rejectsDuplicateProjectNames() {
        // Arrange
        RenderedVmModule module = emptyModule("Math");
        VmProgramAssemblyService assembly = new VmProgramAssemblyService(List.of());

        // Act
        Throwable duplicateProjectFailure = catchThrowable(() -> assembly.assembleVmProgram(List.of(module, module)));

        // Assert
        assertThat(duplicateProjectFailure)
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Math");
    }

    @Test
    @DisplayName("Bundled library modules must have distinct class names")
    void rejectsDuplicateLibraryNames() {
        // Arrange
        RenderedVmModule module = emptyModule("Math");

        // Act
        Throwable duplicateLibraryFailure = catchThrowable(() -> new VmProgramAssemblyService(List.of(module, module)));

        // Assert
        assertThat(duplicateLibraryFailure)
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Math");
    }

    /** Supplies an empty module so selection is tested independently of VM translation. */
    private RenderedVmModule emptyModule(String name) {
        return new RenderedVmModule(new VmModule(name, List.of()), "");
    }
}
