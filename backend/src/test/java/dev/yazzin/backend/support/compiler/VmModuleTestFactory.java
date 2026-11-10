package dev.yazzin.backend.support.compiler;

import dev.yazzin.backend.domain.model.nand2tetris.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.nand2tetris.vm.VmInstruction;
import dev.yazzin.backend.domain.model.nand2tetris.vm.VmModule;
import dev.yazzin.backend.domain.service.vm.VmTextRenderingService;
import java.util.List;

/** Creates rendered VM modules from explicit instructions for mapping and CPU tests. */
public final class VmModuleTestFactory {
    private VmModuleTestFactory() {}

    /** Keeps the supplied VM instruction objects alongside their production-rendered text. */
    public static RenderedVmModule renderModule(String moduleName, VmInstruction... instructions) {
        VmModule vmModule = new VmModule(moduleName, List.of(instructions));
        String vmText = new VmTextRenderingService().render(vmModule);
        return new RenderedVmModule(vmModule, vmText);
    }
}
