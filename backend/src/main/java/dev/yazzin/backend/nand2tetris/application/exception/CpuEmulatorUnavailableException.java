package dev.yazzin.backend.nand2tetris.application.exception;

/** Reports missing CPU tools or a missing worker JAR. */
public final class CpuEmulatorUnavailableException extends RuntimeException {
    /** Describes why CPU validation is unavailable for the API response. */
    public CpuEmulatorUnavailableException(String message) {
        super(message);
    }
}
