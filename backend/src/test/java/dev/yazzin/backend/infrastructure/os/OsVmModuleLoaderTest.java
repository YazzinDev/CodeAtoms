package dev.yazzin.backend.infrastructure.os;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmInstruction;
import dev.yazzin.backend.domain.service.vm.VmTextRenderingService;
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
        //Arrange
        List<RenderedVmModule> modules = new OsVmModuleLoader().loadModules();
        Map<String, String> labelOwners = new HashMap<>();
        Map<String, String> jumpOwners = new HashMap<>();

        //Act
        for (RenderedVmModule module : modules) {
            String functionName = "";
            for (VmInstruction instruction : module.module().instructions()) {
                switch (instruction) {
                    case VmInstruction.Function function -> functionName = function.functionName();
                    case VmInstruction.Label label -> {
                        assertThat(label.name())
                                .startsWith("OS." + module.module().moduleName() + ".");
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

        //Assert
        assertThat(labelOwners).isNotEmpty();
        assertThat(jumpOwners).isNotEmpty();
        jumpOwners.forEach((label, owner) -> assertThat(labelOwners).containsEntry(label, owner));
        assertThat(labelOwners.keySet()).noneMatch(name -> name.startsWith("IF_") || name.startsWith("WHILE_"));
    }

    /** Keeps repeated jumps to a target valid only when they belong to the same function. */
    private void recordJump(Map<String, String> owners, String label, String functionName) {
        String previousOwner = owners.putIfAbsent(label, functionName);
        if (previousOwner != null) assertThat(previousOwner).isEqualTo(functionName);
    }

    @Test
    @DisplayName("All eight fixed OS modules load as typed instructions with unchanged VM text")
    void loadsFixedModules() {
        //Arrange
        OsVmModuleLoader loader = new OsVmModuleLoader();
        VmTextRenderingService renderer = new VmTextRenderingService();

        //Act
        List<RenderedVmModule> modules = loader.loadModules();

        //Assert
        assertThat(modules)
                .extracting(module -> module.module().moduleName())
                .containsExactly("Array", "Keyboard", "Math", "Memory", "Output", "Screen", "String", "Sys");
        assertThat(modules).allSatisfy(module -> {
            assertThat(module.text()).endsWith("\n");
            assertThat(renderer.render(module.module()))
                    .isEqualTo(module.text().substring(0, module.text().length() - 1));
        });
    }

    @Test
    @DisplayName("OS calls resolve within the package except for the application entry Main.main")
    void includesIndirectDependencies() {
        //Arrange
        List<RenderedVmModule> modules = new OsVmModuleLoader().loadModules();
        Set<String> functions = new HashSet<>();

        //Act
        List<VmInstruction> instructions = modules.stream()
                .flatMap(module -> module.module().instructions().stream())
                .toList();
        for (VmInstruction instruction : instructions) {
            if (instruction instanceof VmInstruction.Function function) {
                assertThat(functions.add(function.functionName()))
                        .as(function.functionName())
                        .isTrue();
            }
        }

        //Assert
        assertThat(functions).doesNotContain("Main.main");
        functions.add("Main.main");
        for (VmInstruction instruction : instructions) {
            if (instruction instanceof VmInstruction.Call call) {
                assertThat(functions).contains(call.functionName());
            }
        }
    }
}
