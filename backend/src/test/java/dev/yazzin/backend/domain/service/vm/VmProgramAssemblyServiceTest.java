package dev.yazzin.backend.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.domain.model.compiler.vm.*;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Project and OS VM module selection")
class VmProgramAssemblyServiceTest {
    @Test
    @DisplayName("A project class replaces its whole OS module without changing later runs")
    void replacesWholeClass() {
        //Arrange
        RenderedVmModule libraryMath = emptyModule("Math");
        RenderedVmModule libraryMemory = emptyModule("Memory");
        VmProgramAssemblyService assembly = new VmProgramAssemblyService(List.of(libraryMath, libraryMemory));
        RenderedVmModule projectMath =
                new RenderedVmModule(new VmModule("Math", List.of(new VmInstruction.Return())), "return\n");
        List<RenderedVmModule> project = new ArrayList<>(List.of(projectMath));

        //Act
        VmProgram program = assembly.assembleVmProgram(project);
        project.clear();
        VmProgram otherRun = assembly.assembleVmProgram(List.of());

        //Assert
        assertThat(program.projectModules()).containsExactly(projectMath);
        assertThat(program.libraryModules()).containsExactly(libraryMemory);
        assertThat(program.modules()).containsExactly(projectMath, libraryMemory);
        assertThat(otherRun.libraryModules()).containsExactly(libraryMath, libraryMemory);
        assertThatThrownBy(() -> program.libraryModules().clear()).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Duplicate module names are rejected within project and library input")
    void rejectsDuplicateNames() {
        //Arrange
        RenderedVmModule module = emptyModule("Math");
        VmProgramAssemblyService assembly = new VmProgramAssemblyService(List.of());

        //Act
        //Assert
        assertThatThrownBy(() -> assembly.assembleVmProgram(List.of(module, module)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Math");
        assertThatThrownBy(() -> new VmProgramAssemblyService(List.of(module, module)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Math");
    }

    /** Supplies an empty module so selection is tested independently of VM translation. */
    private RenderedVmModule emptyModule(String name) {
        return new RenderedVmModule(new VmModule(name, List.of()), "");
    }
}
