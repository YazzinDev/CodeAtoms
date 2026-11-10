package dev.yazzin.backend.nand2tetris.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import dev.yazzin.backend.nand2tetris.infrastructure.os.OsVmModuleLoader;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("OS function selection before Hack translation")
class VmLibrarySelectionServiceTest {
    private final VmTextRenderingService renderer = new VmTextRenderingService();

    @Test
    @DisplayName("Selection follows startup, direct calls and recursive library dependencies")
    void retainsRequiredFunctionsAndIdentity() {
        // Arrange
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

        // Act
        List<VmModule> selected = new VmLibrarySelectionService().selectRequiredLibraryFunctions(all, true);

        // Assert
        assertThat(selected).hasSize(2);
        VmModule selectedLibrary = selected.getLast();
        assertThat(selectedLibrary.instructions().stream()
                        .filter(VmInstruction.Function.class::isInstance)
                        .map(VmInstruction.Function.class::cast)
                        .map(VmInstruction.Function::functionName))
                .containsExactly("Library.direct", "Library.indirect", "Library.startup");
        assertThat(selectedLibrary.instructions().getFirst()).isSameAs(direct);
        assertThat(selectedLibrary.instructions().get(1)).isSameAs(recursive);
        assertThat(library.text()).contains("Library.unused");
    }

    @Test
    @DisplayName("A standalone class includes transitive OS calls without selecting startup")
    void selectsDependenciesWithoutBootstrap() {
        // Arrange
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

        // Act
        List<VmModule> selected = new VmLibrarySelectionService().selectRequiredLibraryFunctions(all, false);

        // Assert
        assertThat(selected).singleElement().satisfies(module -> {
            assertThat(module.moduleName()).isEqualTo("Library");
            assertThat(module.instructions().stream()
                            .filter(VmInstruction.Function.class::isInstance)
                            .map(VmInstruction.Function.class::cast)
                            .map(VmInstruction.Function::functionName))
                    .containsExactly("Library.direct", "Library.indirect");
        });
    }

    @Test
    @DisplayName("Startup follows every OS initializer without selecting the rest of each class")
    void followsCompleteStartupThroughLibraryCalls() {
        // Arrange
        RenderedVmModule project =
                module("Main", List.of(new VmInstruction.Function("Main.main", 0), new VmInstruction.Return()));
        List<RenderedVmModule> libraries = new OsVmModuleLoader().loadModules();
        VmProgram program = new VmProgram(List.of(project), libraries);

        // Act
        List<VmModule> selected = new VmLibrarySelectionService().selectRequiredLibraryFunctions(program, true);

        // Assert
        assertThat(selected.stream()
                        .flatMap(module -> module.instructions().stream())
                        .filter(VmInstruction.Function.class::isInstance)
                        .map(VmInstruction.Function.class::cast)
                        .map(VmInstruction.Function::functionName))
                .containsExactly(
                        "Array.new",
                        "Keyboard.init",
                        "Math.init",
                        "Math.multiply",
                        "Math.divide",
                        "Math.bit",
                        "Memory.init",
                        "Memory.peek",
                        "Memory.poke",
                        "Memory.alloc",
                        "Output.init",
                        "Output.initMap",
                        "Output.create",
                        "Output.getMap",
                        "Output.drawChar",
                        "Output.moveCursor",
                        "Output.printChar",
                        "Output.println",
                        "Output.backSpace",
                        "Screen.init",
                        "String.newLine",
                        "String.backSpace",
                        "Sys.init",
                        "Sys.halt",
                        "Sys.error");
        // Sys.init remains the original complete body, including all initialization calls and result pops.
        List<VmInstruction> originalSysInstructions =
                libraries.getLast().module().instructions();
        int startupEnd = 1;
        while (!(originalSysInstructions.get(startupEnd) instanceof VmInstruction.Function)) {
            startupEnd++;
        }
        for (int index = 0; index < startupEnd; index++) {
            assertThat(selected.getLast().instructions().get(index)).isSameAs(originalSysInstructions.get(index));
        }
    }

    @Test
    @DisplayName("A project Sys.init retains control of initialization and its call dependencies")
    void preservesProjectStartup() {
        // Arrange
        RenderedVmModule sys = module(
                "Sys",
                List.of(
                        new VmInstruction.Function("Sys.init", 0),
                        new VmInstruction.Call("Keyboard.init", 0),
                        new VmInstruction.Call("Main.main", 0),
                        new VmInstruction.Return()));
        RenderedVmModule project = module(
                "Main",
                List.of(
                        new VmInstruction.Function("Main.main", 0),
                        new VmInstruction.Call("Math.multiply", 2),
                        new VmInstruction.Return()));
        VmProgram program = new VmProgramAssemblyService(new OsVmModuleLoader().loadModules())
                .assembleVmProgram(List.of(project, sys));

        // Act
        List<VmModule> selected = new VmLibrarySelectionService().selectRequiredLibraryFunctions(program, true);

        String selectedLibraryText = renderer.render(selected.getLast());

        // Assert
        assertThat(program.projectModules()).containsExactly(project, sys);
        assertThat(selected).extracting(VmModule::moduleName).containsExactly("Keyboard", "Math");
        assertThat(selectedLibraryText).doesNotContain("function Math.init");
    }

    /** Gives the selector real VM text while retaining supplied instruction objects. */
    private RenderedVmModule module(String name, List<VmInstruction> instructions) {
        VmModule module = new VmModule(name, instructions);
        return new RenderedVmModule(module, renderer.render(module));
    }
}
