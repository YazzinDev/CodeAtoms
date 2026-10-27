package dev.yazzin.backend.domain.service.vm;

import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmProgram;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Adds the OS implementations that are not supplied by the project itself. */
public final class VmProgramAssemblyService {
    private final List<RenderedVmModule> libraryModules;

    /** Retains the fixed library package shared by independent compilation runs. */
    public VmProgramAssemblyService(List<RenderedVmModule> libraryModules) {
        this.libraryModules = List.copyOf(libraryModules);
        moduleNames(this.libraryModules);
    }

    /** A project class replaces the whole OS class, matching Jack semantic analysis. */
    public VmProgram assemble(List<RenderedVmModule> projectModules) {
        Set<String> projectNames = moduleNames(projectModules);
        List<RenderedVmModule> selectedLibrary = libraryModules.stream()
                .filter(module -> !projectNames.contains(module.module().moduleName()))
                .toList();
        return new VmProgram(projectModules, selectedLibrary);
    }

    /** Rejects duplicate module names because their static variables would share one namespace. */
    private Set<String> moduleNames(List<RenderedVmModule> modules) {
        Set<String> names = new HashSet<>();
        for (RenderedVmModule module : modules) {
            if (!names.add(module.module().moduleName())) {
                throw new IllegalArgumentException(
                        "Duplicate VM module: " + module.module().moduleName());
            }
        }
        return names;
    }
}
