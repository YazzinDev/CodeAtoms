package dev.yazzin.backend.nand2tetris.domain.exception.compiler;

/** Reports invalid submitted VM-to-Hack mapping definitions. */
public final class InvalidVmHackMappingException extends RuntimeException {
    /** Reports an invalid mapping that has no underlying parser error. */
    public InvalidVmHackMappingException(String message) {
        super(message);
    }

    /** Retains the invalid mapping detail for the compilation response. */
    public InvalidVmHackMappingException(String message, Throwable cause) {
        super(message, cause);
    }
}
