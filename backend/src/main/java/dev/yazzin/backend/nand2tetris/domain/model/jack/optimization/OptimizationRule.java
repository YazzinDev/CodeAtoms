package dev.yazzin.backend.nand2tetris.domain.model.jack.optimization;

/** Names the AST transformation recorded in an optimization step. */
public enum OptimizationRule {
    CONSTANT_FOLDING,
    UNREACHABLE_CODE_ELIMINATION,
    CONSTANT_PROPAGATION,
    DEAD_ASSIGNMENT_ELIMINATION,
    UNUSED_VARIABLE_ELIMINATION
}
