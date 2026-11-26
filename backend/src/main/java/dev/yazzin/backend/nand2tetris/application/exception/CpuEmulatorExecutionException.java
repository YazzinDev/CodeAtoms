package dev.yazzin.backend.nand2tetris.application.exception;

/** Reports that CPU execution failed, so the mapping could not be evaluated. */
public final class CpuEmulatorExecutionException extends RuntimeException {
    /** Keeps the original emulator or interruption error as the cause for diagnosis. */
    public CpuEmulatorExecutionException(String message, Throwable cause) {
        super(message, cause);
    }
}
