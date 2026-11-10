package dev.yazzin.backend.nand2tetris.domain.exception.compiler;

/** Reports an unresolved or conflicting name in a VM program. */
public final class VmLinkException extends RuntimeException {
    /** Keeps the faulty symbol visible to the caller without an incomplete assembly result. */
    public VmLinkException(String message) {
        super(message);
    }
}
