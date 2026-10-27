package dev.yazzin.backend.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.compiler.vm.*;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("OS function selection before Hack translation")
class VmLibrarySelectionServiceTest {
    private final VmTextRenderingService renderer = new VmTextRenderingService();

    @Test
    @DisplayName("Selection follows startup, direct calls and recursive library dependencies")
    void retainsRequiredFunctionsAndIdentity() {
        //Arrange
        RenderedVmModule project = module(
                "Main",
                List.of(
                        new VmInstruction.Function("Main.main", 0),
                        new VmInstruction.Call("Library.direct", 0),
                        new VmInstruction.Return()));
        RenderedVmModule sys = module(
                "Sys",
                List.of(
                        new VmInstruction.Function("Sys.init", 0),
                        new VmInstruction.Call("Library.startup", 0),
                        new VmInstruction.Call("Main.main", 0),
                        new VmInstruction.Return()));
        VmInstruction direct = new VmInstruction.Function("Library.direct", 0);
        VmInstruction recursive = new VmInstruction.Call("Library.indirect", 0);
        RenderedVmModule library = module(
                "Library",
                List.of(
                        direct,
                        recursive,
                        new VmInstruction.Return(),
                        new VmInstruction.Function("Library.indirect", 0),
                        new VmInstruction.Call("Library.direct", 0),
                        new VmInstruction.Return(),
                        new VmInstruction.Function("Library.startup", 0),
                        new VmInstruction.Return(),
                        new VmInstruction.Function("Library.unused", 0),
                        new VmInstruction.Return()));
        VmProgram all = new VmProgram(List.of(project), List.of(sys, library));

        //Act
        VmProgram selected = new VmLibrarySelectionService(renderer).select(all, true);

        //Assert
        assertThat(selected.projectModules()).containsExactly(project);
        assertThat(selected.libraryModules()).hasSize(2);
        RenderedVmModule selectedLibrary = selected.libraryModules().getLast();
        assertThat(selectedLibrary.text())
                .contains("Library.direct", "Library.indirect", "Library.startup")
                .doesNotContain("Library.unused");
        assertThat(selectedLibrary.module().instructions().getFirst()).isSameAs(direct);
        assertThat(selectedLibrary.module().instructions().get(1)).isSameAs(recursive);
        assertThat(library.text()).contains("Library.unused");
    }

    @Test
    @DisplayName("A standalone class includes transitive OS calls without selecting startup")
    void selectsDependenciesWithoutBootstrap() {
        //Arrange
        RenderedVmModule project = module(
                "Helper",
                List.of(
                        new VmInstruction.Function("Helper.value", 0),
                        new VmInstruction.Call("Library.direct", 0),
                        new VmInstruction.Return()));
        RenderedVmModule sys = module(
                "Sys",
                List.of(
                        new VmInstruction.Function("Sys.init", 0),
                        new VmInstruction.Call("Main.main", 0),
                        new VmInstruction.Return()));
        RenderedVmModule library = module(
                "Library",
                List.of(
                        new VmInstruction.Function("Library.direct", 0),
                        new VmInstruction.Call("Library.indirect", 0),
                        new VmInstruction.Return(),
                        new VmInstruction.Function("Library.indirect", 0),
                        new VmInstruction.Return(),
                        new VmInstruction.Function("Library.unused", 0),
                        new VmInstruction.Return()));
        VmProgram all = new VmProgram(List.of(project), List.of(sys, library));

        //Act
        VmProgram selected = new VmLibrarySelectionService(renderer).select(all, false);

        //Assert
        assertThat(selected.projectModules()).containsExactly(project);
        assertThat(selected.libraryModules()).singleElement().satisfies(module -> {
            assertThat(module.module().moduleName()).isEqualTo("Library");
            assertThat(module.text())
                    .contains("Library.direct", "Library.indirect")
                    .doesNotContain("Sys.init", "Main.main", "Library.unused");
        });
    }

    /** Gives the selector real VM text while retaining supplied instruction objects. */
    private RenderedVmModule module(String name, List<VmInstruction> instructions) {
        VmModule module = new VmModule(name, instructions);
        return new RenderedVmModule(module, renderer.render(module));
    }
}
