package dev.yazzin.backend.domain.service.hack;

import dev.yazzin.backend.domain.compiler.hack.HackCompiler;
import dev.yazzin.backend.domain.model.nand2tetris.hack.HackInstruction;
import dev.yazzin.backend.domain.model.nand2tetris.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.nand2tetris.hack.VmHackMapping;
import dev.yazzin.backend.domain.model.nand2tetris.vm.RenderedVmModule;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Compiles prepared VM modules to Hack instructions and renders the shared assembly. */
@RequiredArgsConstructor
public final class HackCompilerService {
    @NonNull
    private final HackCompiler hackCompiler;

    @NonNull
    private final HackTextRenderingService hackTextRenderingService;

    /** Uses supplied mappings without loading resources or depending on Application. */
    public RenderedHackProgram compile(
            List<RenderedVmModule> modules,
            boolean initializeStack,
            List<VmHackMapping> defaults,
            List<VmHackMapping> replacements,
            CompilationObserver observer) {
        List<HackInstruction> instructions =
                hackCompiler.compile(modules, initializeStack, defaults, replacements, observer);
        return hackTextRenderingService.render(instructions, initializeStack, observer);
    }
}
