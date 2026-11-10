package dev.yazzin.backend.nand2tetris.application.model;

import lombok.NonNull;

/** Describes a limitation that leaves earlier compilation results available. */
public record CompilationWarning(
        @NonNull String code, @NonNull String message) {}
