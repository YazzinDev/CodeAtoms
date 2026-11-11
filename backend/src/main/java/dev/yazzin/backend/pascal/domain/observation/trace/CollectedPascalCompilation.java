package dev.yazzin.backend.pascal.domain.observation.trace;

import dev.yazzin.backend.pascal.domain.model.PascalCompilationResult;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import lombok.NonNull;

/** Holds one Pascal source, its successful compiler result and observations for trace assembly. */
public record CollectedPascalCompilation(
        @NonNull SourceDocument sourceDocument,
        @NonNull PascalCompilationResult.Success compilationResult,
        @NonNull PascalCompilationObservations observations) {}
