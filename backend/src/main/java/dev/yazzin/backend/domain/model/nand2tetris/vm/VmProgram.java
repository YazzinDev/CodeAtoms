package dev.yazzin.backend.domain.model.nand2tetris.vm;

import java.util.List;
import java.util.stream.Stream;
import lombok.NonNull;

/** Keeps project output separate from the OS modules needed to run it. */
public record VmProgram(
        @NonNull List<RenderedVmModule> projectModules,
        @NonNull List<RenderedVmModule> libraryModules) {
    /** Keeps the selected program unchanged if a caller later changes its input lists. */
    public VmProgram {
        projectModules = List.copyOf(projectModules);
        libraryModules = List.copyOf(libraryModules);
    }

    /** Returns project and library modules in translation order without merging their namespaces. */
    public List<RenderedVmModule> modules() {
        return Stream.concat(projectModules.stream(), libraryModules.stream()).toList();
    }
}
