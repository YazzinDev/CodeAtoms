package dev.yazzin.backend.nand2tetris.domain.service.vm;

import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Creates VM startup once, before Hack translation sees the program. */
@RequiredArgsConstructor
public final class VmBootstrapService {
    @NonNull
    private final VmTextRenderingService vmTextRenderingService;

    /** Calls OS initialization and waits if it returns. All names avoid existing program symbols. */
    public VmBootstrap createVmBootstrap(VmProgram program, CompilationObserver observer) {
        Set<String> moduleNames = new HashSet<>();
        Set<String> symbols = new HashSet<>();
        for (RenderedVmModule module : program.modules()) {
            moduleNames.add(module.module().moduleName());
            reserveSymbols(module.module(), symbols);
        }
        String moduleName = findAvailableName("Bootstrap", moduleNames);
        String haltLabel = findAvailableName("BOOTSTRAP_END", symbols);
        VmInstruction.Call call = new VmInstruction.Call("Sys.init", 0);
        VmInstruction.Label label = new VmInstruction.Label(haltLabel);
        VmInstruction.Goto jump = new VmInstruction.Goto(haltLabel);
        VmModule module = new VmModule(moduleName, List.of(call, label, jump));
        String text = vmTextRenderingService.render(module, observer);
        RenderedVmModule renderedModule = new RenderedVmModule(module, text);
        VmBootstrap bootstrap = new VmBootstrap(renderedModule);
        observer.vmBootstrapPrepared(bootstrap);
        return bootstrap;
    }

    /** A startup label must not take a function, branch label or static variable name. */
    private void reserveSymbols(VmModule module, Set<String> symbols) {
        for (VmInstruction instruction : module.instructions()) {
            switch (instruction) {
                case VmInstruction.Function function -> symbols.add(function.functionName());
                case VmInstruction.Label label -> symbols.add(label.name());
                case VmInstruction.Call call -> symbols.add(call.functionName());
                case VmInstruction.Goto jump -> symbols.add(jump.label());
                case VmInstruction.IfGoto jump -> symbols.add(jump.label());
                case VmInstruction.Push push ->
                    reserveStaticSymbol(module.moduleName(), push.segment(), push.index(), symbols);
                case VmInstruction.Pop pop ->
                    reserveStaticSymbol(module.moduleName(), pop.segment(), pop.index(), symbols);
                default -> {}
            }
        }
    }

    /** Static symbols share the Hack namespace with the generated startup label. */
    private void reserveStaticSymbol(String moduleName, VmSegment segment, int index, Set<String> symbols) {
        if (segment == VmSegment.STATIC) symbols.add(moduleName + "." + index);
    }

    /** Uses a run-local suffix so repeated compilations choose the same free name. */
    private String findAvailableName(String prefix, Set<String> reserved) {
        int suffix = 0;
        String name = prefix + "_" + suffix;
        while (reserved.contains(name)) name = prefix + "_" + ++suffix;
        return name;
    }
}
