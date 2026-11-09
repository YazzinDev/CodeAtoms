package dev.yazzin.backend.application.model;

import lombok.NonNull;

/** Describes a limitation that leaves earlier compilation results available. */
public record CompilationWarning(
        @NonNull String code, @NonNull String message) {}
