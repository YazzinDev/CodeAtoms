package dev.yazzin.backend.support.compiler;

import dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.nand2tetris.vm.RenderedVmModule;
import java.util.List;

/** Holds checked class ASTs and project VM modules for tests that inspect both compiler stages. */
public record AstAndVmTestProgram(List<ClassNode> classes, List<RenderedVmModule> vmModules) {
    /** Keeps fixture outputs stable for comparisons between observed and unobserved runs. */
    public AstAndVmTestProgram {
        classes = List.copyOf(classes);
        vmModules = List.copyOf(vmModules);
    }
}
