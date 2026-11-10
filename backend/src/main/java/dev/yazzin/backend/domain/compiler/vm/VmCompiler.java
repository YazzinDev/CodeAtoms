package dev.yazzin.backend.domain.compiler.vm;

import dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.nand2tetris.vm.VmModule;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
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
