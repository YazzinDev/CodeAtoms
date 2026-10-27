package dev.yazzin.backend.domain.service.binary;

import dev.yazzin.backend.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.domain.model.compiler.binary.BinaryInstruction;
import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Compiles typed Hack assembly to machine words and renders the shared binary text. */
@RequiredArgsConstructor
public final class BinaryCompilerService {
    @NonNull
    private final BinaryCompiler binaryCompiler;

    @NonNull
    private final BinaryTextRenderingService binaryTextRenderingService;

    /** Renders the exact words reported during assembly so their trace ranges remain connected. */
    public RenderedBinaryProgram compile(RenderedHackProgram program, CompilationObserver observer) {
        List<BinaryInstruction> instructions = binaryCompiler.compile(program, observer);
        return binaryTextRenderingService.render(instructions, observer);
    }
}
