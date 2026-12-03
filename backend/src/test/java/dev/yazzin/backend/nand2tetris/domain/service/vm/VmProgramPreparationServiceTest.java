package dev.yazzin.backend.nand2tetris.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("VM program preparation")
class VmProgramPreparationServiceTest {
    @Test
    @DisplayName("Links only the selected library functions")
    void includesSelectedLibraryFunctions() {
        // Arrange
        VmInstruction libraryFunction = new VmInstruction.Function("Library.used", 0);
        VmInstruction libraryReturn = new VmInstruction.Return();
        VmModule libraryModule = new VmModule(
                "Library",
                List.of(
                        libraryFunction,
                        libraryReturn,
                        new VmInstruction.Function("Library.unused", 0),
                        new VmInstruction.Return()));
        RenderedVmModule library = new RenderedVmModule(libraryModule, "original library text");
        VmModule projectModule = new VmModule(
                "Project",
                List.of(
                        new VmInstruction.Function("Project.run", 0),
                        new VmInstruction.Call("Library.used", 0),
                        new VmInstruction.Return()));
        RenderedVmModule project = new RenderedVmModule(projectModule, "project text");
        VmTextRenderingService renderer = new VmTextRenderingService();
        VmProgramPreparationService preparation = new VmProgramPreparationService(
                new VmProgramAssemblyService(List.of(library)),
                new VmLibrarySelectionService(),
                renderer,
                new VmBootstrapService(renderer));

        // Act
        PreparedVmProgram result = preparation.prepareVmProgram(List.of(), List.of(project));

        // Assert
        assertThat(result.modules()).hasSize(2);
        assertThat(result.modules().getFirst()).isSameAs(project);
        RenderedVmModule selected = result.modules().get(1);
        assertThat(selected.text()).isEqualTo("function Library.used 0\nreturn");
        assertThat(selected.module().instructions()).containsExactly(libraryFunction, libraryReturn);
        assertThat(selected.module().instructions().getFirst()).isSameAs(libraryFunction);
    }
}
