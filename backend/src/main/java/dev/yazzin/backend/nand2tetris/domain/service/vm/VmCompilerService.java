package dev.yazzin.backend.nand2tetris.domain.service.vm;

import dev.yazzin.backend.nand2tetris.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.vm.PreparedVmProgram;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.ArrayList;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Compiles checked ASTs to a VM program with required OS functions and startup settings. */
@RequiredArgsConstructor
public final class VmCompilerService {
    @NonNull
    private final VmCompiler vmCompiler;

    @NonNull
    private final VmTextRenderingService vmTextRenderingService;

    @NonNull
    private final VmProgramPreparationService vmProgramPreparationService;

    /**
     * Returns all VM input needed by Hack compilation, using the same instruction objects and
     * observer.
     */
    public PreparedVmProgram compile(List<ClassNode> classes, CompilationObserver observer) {
        List<VmModule> modules = vmCompiler.compile(classes, observer);
        List<RenderedVmModule> rendered = new ArrayList<>();
        for (VmModule module : modules) {
            String text = vmTextRenderingService.render(module, observer);
            RenderedVmModule output = new RenderedVmModule(module, text);
            rendered.add(output);
        }
        return vmProgramPreparationService.prepareVmProgram(classes, rendered, observer);
    }
}
