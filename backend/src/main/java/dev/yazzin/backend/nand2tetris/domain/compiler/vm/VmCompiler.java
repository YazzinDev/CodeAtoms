package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.ArrayList;
import java.util.List;
import lombok.NonNull;

/** Translates the class ASTs into separate named VM modules. */
public final class VmCompiler {
    /** Creates one translator per class and passes the same observer to each translator. */
    public List<VmModule> compile(@NonNull List<ClassNode> classes, @NonNull CompilationObserver observer) {
        LabelCounter labelCounter = new LabelCounter();
        List<VmModule> modules = new ArrayList<>();
        for (ClassNode classNode : classes) {
            AstToVmTranslator astToVmTranslator = new AstToVmTranslator(classNode, labelCounter, observer);
            modules.add(astToVmTranslator.translate());
        }
        return List.copyOf(modules);
    }
}
