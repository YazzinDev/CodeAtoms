package dev.yazzin.backend.nand2tetris.domain.service.jack;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Checks JACK source and returns class ASTs or source diagnostics. */
@RequiredArgsConstructor
public final class JackCompilerService {
    @NonNull
    private final JackCompiler jackCompiler;

    /** Keeps JACK analysis independent of the following VM stage. */
    public JackAstCompilationResult compile(
            @NonNull List<SourceDocument> sources, @NonNull CompilationObserver observer) {
        return jackCompiler.compile(sources, observer);
    }
}
