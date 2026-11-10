package dev.yazzin.backend.domain.service.jack;

import dev.yazzin.backend.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.domain.model.nand2tetris.jack.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.shared.source.SourceDocument;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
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
