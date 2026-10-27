package dev.yazzin.backend.domain.service.hack;

import dev.yazzin.backend.domain.compiler.hack.HackCompiler;
import dev.yazzin.backend.domain.model.compiler.hack.HackBlock;
import dev.yazzin.backend.domain.model.compiler.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.compiler.hack.VmHackMapping;
import dev.yazzin.backend.domain.model.compiler.vm.PreparedVmProgram;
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
            PreparedVmProgram preparedVmProgram,
            List<VmHackMapping> defaults,
            List<VmHackMapping> replacements,
            CompilationObserver observer) {
        List<HackBlock> blocks = hackCompiler.compile(preparedVmProgram, defaults, replacements, observer);
        return hackTextRenderingService.render(
                blocks, preparedVmProgram.bootstrap().isPresent(), observer);
    }
}
