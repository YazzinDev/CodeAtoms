package dev.yazzin.backend.domain.service.vm;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.SubroutineNode;
import dev.yazzin.backend.domain.model.compiler.symbol.SubroutineKind;
import dev.yazzin.backend.domain.model.compiler.vm.*;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import java.util.List;
import java.util.Optional;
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
    public PreparedVmProgram prepare(
            List<ClassNode> classes, List<RenderedVmModule> vmModules, CompilationObserver observer) {
        boolean includeBootstrap = hasMainEntry(classes);
        VmProgram program = vmProgramAssemblyService.assemble(vmModules);
        program = vmLibrarySelectionService.select(program, includeBootstrap);
        observeLibrary(program, observer);
        Optional<VmBootstrap> bootstrap = Optional.empty();
        if (includeBootstrap) {
            VmBootstrap startup = vmBootstrapService.create(program, observer);
            bootstrap = Optional.of(startup);
        }
        return new PreparedVmProgram(program, bootstrap);
    }

    /** A class or method named main alone cannot be called as the program entry. */
    private boolean hasMainEntry(List<ClassNode> classes) {
        return classes.stream()
                .flatMap(node -> node.subroutines().stream())
                .map(SubroutineNode::subroutineSymbol)
                .anyMatch(symbol -> symbol.qualifiedName().equals("Main.main")
                        && symbol.kind() == SubroutineKind.FUNCTION
                        && symbol.parameterTypes().isEmpty());
    }

    /** Reports fixed VM instructions and renders their ranges without constructing a library AST. */
    private void observeLibrary(VmProgram program, CompilationObserver observer) {
        for (RenderedVmModule module : program.libraryModules()) {
            for (VmInstruction instruction : module.module().instructions()) {
                observer.vmLibraryInstructionEmitted(module.module().moduleName(), instruction);
            }
            vmTextRenderingService.render(module.module(), observer);
        }
    }
}
