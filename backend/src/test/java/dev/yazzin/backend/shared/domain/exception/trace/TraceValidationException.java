package dev.yazzin.backend.shared.domain.exception.trace;

/** Reports a broken graph invariant in a compiled trace under test. */
public final class TraceValidationException extends RuntimeException {
    /** Identifies the invariant that failed. */
    public TraceValidationException(String message) {
        super(message);
    }
}
