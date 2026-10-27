package dev.yazzin.backend.support.compiler;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import java.util.List;

/** Holds outputs from two separately invoked stages for VM and CPU test fixtures. */
public record CompiledTestProgram(List<ClassNode> classes, List<RenderedVmModule> vmModules) {
    /** Keeps fixture outputs stable for comparisons between observed and unobserved runs. */
    public CompiledTestProgram {
        classes = List.copyOf(classes);
        vmModules = List.copyOf(vmModules);
    }
}
