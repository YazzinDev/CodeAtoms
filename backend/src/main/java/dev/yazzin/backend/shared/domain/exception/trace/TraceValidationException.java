package dev.yazzin.backend.shared.domain.exception.trace;

/** Stops export when collected fragments cannot form a consistent trace. */
public final class TraceValidationException extends RuntimeException {
    /** Keeps the failed invariant available for server logs and tests. */
    public TraceValidationException(String message) {
        super(message);
    }
}
