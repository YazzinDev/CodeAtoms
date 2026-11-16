package dev.yazzin.backend.nand2tetris.application.exception;

/** Reports that the CPU process failed to return results, so the mapping could not be evaluated. */
public final class CpuEmulatorExecutionException extends RuntimeException {
    /** Keeps the original process or file error as the cause for diagnosis. */
    public CpuEmulatorExecutionException(String message, Throwable cause) {
        super(message, cause);
    }
}
