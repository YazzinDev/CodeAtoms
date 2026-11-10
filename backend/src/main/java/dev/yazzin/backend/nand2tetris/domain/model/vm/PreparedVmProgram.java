package dev.yazzin.backend.nand2tetris.domain.model.vm;

import java.util.List;
import lombok.NonNull;

/** Contains bootstrap, project and selected library modules in Hack translation order. */
public record PreparedVmProgram(@NonNull List<RenderedVmModule> modules, boolean initializeStack) {
    /** Keeps translation order stable when the preparation list changes. */
    public PreparedVmProgram {
        modules = List.copyOf(modules);
    }
}
