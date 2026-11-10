package dev.yazzin.backend.domain.service.binary;

import dev.yazzin.backend.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.domain.model.nand2tetris.binary.BinaryCompilationResult;
import dev.yazzin.backend.domain.model.nand2tetris.binary.BinaryEncodingResult;
import dev.yazzin.backend.domain.model.nand2tetris.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.nand2tetris.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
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
        switch (binaryEncodingResult) {
            case BinaryEncodingResult.Success success -> {
                RenderedBinaryProgram binaryProgram =
                        binaryTextRenderingService.render(success.instructions(), observer);
                return new BinaryCompilationResult.Success(binaryProgram);
            }
            case BinaryEncodingResult.RomLimitExceeded ignored -> {
                return new BinaryCompilationResult.RomLimitExceeded();
            }
        }
    }
}
