package dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic;

/** Describes a limit that prevents binary output while earlier stages remain available. */
public record CompilationWarningDto(String code, String message) {}
