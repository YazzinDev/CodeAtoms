package dev.yazzin.backend.nand2tetris.domain.exception.compiler;

/** Reports assembly that cannot be represented by the Hack machine. */
public final class HackAssemblyException extends RuntimeException {
    /** Keeps the concrete assembly error available to the compilation response. */
    public HackAssemblyException(String message) {
        super(message);
    }
}
