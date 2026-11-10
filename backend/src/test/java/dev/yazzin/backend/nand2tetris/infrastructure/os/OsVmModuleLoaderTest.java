package dev.yazzin.backend.nand2tetris.infrastructure.os;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Bundled semester OS resources")
class OsVmModuleLoaderTest {
    @Test
    @DisplayName("OS labels have separate names and every jump resolves in its defining function")
    void labelsDoNotCollideWithProjectLabels() {
        // Arrange
        OsVmModuleLoader loader = new OsVmModuleLoader();

        // Act
        List<RenderedVmModule> modules = loader.loadModules();

        // Assert
        Map<String, String> labelOwners = new HashMap<>();
        Map<String, String> jumpOwners = new HashMap<>();
        modules.forEach(module -> assertScopedLabels(module, labelOwners, jumpOwners));
        assertThat(labelOwners).isNotEmpty();
        assertThat(jumpOwners).isNotEmpty();
        jumpOwners.forEach((label, owner) -> assertThat(labelOwners).containsEntry(label, owner));
    }

    /** Checks that every label is unique and each branch stays inside its defining function. */
    private void assertScopedLabels(
            RenderedVmModule module, Map<String, String> labelOwners, Map<String, String> jumpOwners) {
        String functionName = "";
        for (VmInstruction instruction : module.module().instructions()) {
            switch (instruction) {
                case VmInstruction.Function function -> functionName = function.functionName();
                case VmInstruction.Label label -> {
                    assertThat(label.name()).startsWith("OS." + module.module().moduleName() + ".");
                    assertThat(labelOwners.putIfAbsent(label.name(), functionName))
                            .as(label.name())
                            .isNull();
                }
                case VmInstruction.Goto jump -> recordJump(jumpOwners, jump.label(), functionName);
                case VmInstruction.IfGoto jump -> recordJump(jumpOwners, jump.label(), functionName);
                default -> {}
            }
        }
    }

    /** Keeps repeated jumps to a target valid only when they belong to the same function. */
    private void recordJump(Map<String, String> owners, String label, String functionName) {
        String previousOwner = owners.putIfAbsent(label, functionName);
        if (previousOwner != null) {
            assertThat(previousOwner).isEqualTo(functionName);
        }
    }

    @Test
    @DisplayName("All eight fixed OS modules load as typed instructions with unchanged VM text")
    void loadsFixedModules() {
        // Arrange
        OsVmModuleLoader loader = new OsVmModuleLoader();
        VmTextRenderingService renderer = new VmTextRenderingService();

        // Act
        List<RenderedVmModule> modules = loader.loadModules();

        List<List<String>> renderedCommands = modules.stream()
                .map(module -> renderer.render(module.module()).lines().toList())
                .toList();

        // Assert
        assertThat(modules)
                .extracting(module -> module.module().moduleName())
                .containsExactly("Array", "Keyboard", "Math", "Memory", "Output", "Screen", "String", "Sys");
        assertThat(modules).zipSatisfy(renderedCommands, (module, commands) -> {
            assertThat(module.text()).endsWith("\n");
            assertThat(commands)
                    .as("VM commands in %s", module.module().moduleName())
                    .containsExactlyElementsOf(module.text().lines().toList());
        });
    }

    @Test
    @DisplayName("OS calls resolve within the package except for the application entry Main.main")
    void includesIndirectDependencies() {
        // Arrange
        OsVmModuleLoader loader = new OsVmModuleLoader();

        // Act
        List<RenderedVmModule> modules = loader.loadModules();
        List<VmInstruction> instructions = modules.stream()
                .flatMap(module -> module.module().instructions().stream())
                .toList();

        // Assert
        List<String> declaredFunctions = instructions.stream()
                .filter(VmInstruction.Function.class::isInstance)
                .map(VmInstruction.Function.class::cast)
                .map(VmInstruction.Function::functionName)
                .toList();
        assertThat(declaredFunctions).doesNotHaveDuplicates().doesNotContain("Main.main");
        Set<String> availableFunctions = new HashSet<>(declaredFunctions);
        availableFunctions.add("Main.main");
        List<String> calledFunctions = instructions.stream()
                .filter(VmInstruction.Call.class::isInstance)
                .map(VmInstruction.Call.class::cast)
                .map(VmInstruction.Call::functionName)
                .toList();
        assertThat(availableFunctions).containsAll(calledFunctions);
    }
}
