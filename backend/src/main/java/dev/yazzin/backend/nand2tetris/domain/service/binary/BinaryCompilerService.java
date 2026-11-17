package dev.yazzin.backend.nand2tetris.domain.service.binary;

import dev.yazzin.backend.nand2tetris.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryEncodingResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Compiles typed Hack assembly to machine words and renders the shared binary text. */
@RequiredArgsConstructor
public final class BinaryCompilerService {
    @NonNull
    private final BinaryCompiler binaryCompiler;

    @NonNull
    private final BinaryTextRenderingService binaryTextRenderingService;

    /** Returns rendered machine words or reports the Hack ROM limit. */
    public BinaryCompilationResult compile(RenderedHackProgram program, CompilationObserver observer) {
        BinaryEncodingResult binaryEncodingResult = binaryCompiler.compile(program, observer);
        BinaryCompilationResult compilationResult = switch (binaryEncodingResult) {
            case BinaryEncodingResult.Success success -> {
                RenderedBinaryProgram binaryProgram = binaryTextRenderingService.render(success, observer);
                yield new BinaryCompilationResult.Success(binaryProgram);
            }
            case BinaryEncodingResult.RomLimitExceeded ignored -> {
                yield new BinaryCompilationResult.RomLimitExceeded();
            }
        };
        return compilationResult;
    }
}
