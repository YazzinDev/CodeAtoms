package dev.yazzin.backend.shared.domain.model.diagnostic;

/** Distinguishes syntax errors from errors in a syntactically valid program. */
public enum DiagnosticCategory {
    SYNTAX,
    SEMANTIC
}
