package dev.yazzin.backend.nand2tetris.domain.model.jack;

/** Identifies the representations produced by the JACK compilation pipeline. */
public final class JackCompilationStages {
    public static final String JACK = "JACK";
    public static final String AST = "AST";
    public static final String OPTIMIZED_AST = "OPTIMIZED_AST";
    public static final String OPTIMIZED_JACK = "OPTIMIZED_JACK";
    public static final String VM = "VM";
    public static final String HACK = "HACK";
    public static final String BINARY = "BINARY";

    private JackCompilationStages() {}
}
