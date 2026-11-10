package dev.yazzin.backend.nand2tetris.domain.service.vm;

import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmProgram;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Adds the OS implementations that are not supplied by the project itself. */
public final class VmProgramAssemblyService {
    private final List<RenderedVmModule> libraryModules;

    /** Retains the fixed library package shared by independent compilation runs. */
    public VmProgramAssemblyService(List<RenderedVmModule> libraryModules) {
        this.libraryModules = List.copyOf(libraryModules);
        collectUniqueModuleNames(this.libraryModules);
    }

    /** An own project class replaces the whole OS class, matching Jack semantic analysis. */
    public VmProgram assembleVmProgram(List<RenderedVmModule> projectModules) {
        Set<String> projectModuleNames = collectUniqueModuleNames(projectModules);
        List<RenderedVmModule> availableLibraryModules = libraryModules.stream()
                .filter(module -> !projectModuleNames.contains(module.module().moduleName()))
                .toList();
        // Library modules still contain all their functions. Function selection happens after assembly.
        return new VmProgram(projectModules, availableLibraryModules);
    }

    /** Rejects duplicate module names because their static variables would share one namespace. */
    private Set<String> collectUniqueModuleNames(List<RenderedVmModule> modules) {
        Set<String> moduleNames = new HashSet<>();
        for (RenderedVmModule module : modules) {
            if (!moduleNames.add(module.module().moduleName())) {
                throw new IllegalArgumentException(
                        "Duplicate VM module: " + module.module().moduleName());
            }
        }
        return moduleNames;
    }
}
