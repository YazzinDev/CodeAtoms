package dev.yazzin.backend.nand2tetris.domain.service.vm;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.SubroutineNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineKind;
import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.ArrayList;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Includes required OS functions for every input and selects whether to add program startup. */
@RequiredArgsConstructor
public final class VmProgramPreparationService {
    @NonNull
    private final VmProgramAssemblyService vmProgramAssemblyService;

    @NonNull
    private final VmLibrarySelectionService vmLibrarySelectionService;

    @NonNull
    private final VmTextRenderingService vmTextRenderingService;

    @NonNull
    private final VmBootstrapService vmBootstrapService;

    /**
     * Always links required OS functions. Main.main enables startup and its initialization functions.
     */
    public PreparedVmProgram prepareVmProgram(
            List<ClassNode> classes, List<RenderedVmModule> vmModules, CompilationObserver observer) {
        boolean includeBootstrap = hasMainEntryFunction(classes);
        VmProgram program = vmProgramAssemblyService.assembleVmProgram(vmModules);
        List<VmModule> selectedLibraryModules =
                vmLibrarySelectionService.selectRequiredLibraryFunctions(program, includeBootstrap);
        List<RenderedVmModule> renderedLibraryModules = renderLibraryModules(selectedLibraryModules, observer);
        program = new VmProgram(program.projectModules(), renderedLibraryModules);
        List<RenderedVmModule> modules = new ArrayList<>();
        if (includeBootstrap) {
            VmBootstrap startup = vmBootstrapService.createVmBootstrap(program, observer);
            modules.add(startup.module());
        }
        modules.addAll(program.modules());
        return new PreparedVmProgram(modules, includeBootstrap);
    }

    /** A class or method named main alone cannot be called as the program entry. */
    private boolean hasMainEntryFunction(List<ClassNode> classes) {
        return classes.stream()
                .flatMap(node -> node.subroutines().stream())
                .map(SubroutineNode::subroutineSymbol)
                .anyMatch(symbol -> symbol.qualifiedName().equals("Main.main")
                        && symbol.kind() == SubroutineKind.FUNCTION
                        && symbol.parameterTypes().isEmpty());
    }

    /** Reports library instructions before rendering their text and ranges in one pass. */
    private List<RenderedVmModule> renderLibraryModules(List<VmModule> libraryModules, CompilationObserver observer) {
        List<RenderedVmModule> renderedLibraryModules = new ArrayList<>();
        for (VmModule module : libraryModules) {
            for (VmInstruction instruction : module.instructions()) {
                observer.vmLibraryInstructionEmitted(module.moduleName(), instruction);
            }
            String text = vmTextRenderingService.render(module, observer);
            renderedLibraryModules.add(new RenderedVmModule(module, text));
        }
        return renderedLibraryModules;
    }
}
