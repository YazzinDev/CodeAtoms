package dev.yazzin.backend.domain.model.compiler.optimization;

/** Names the AST transformation recorded in an optimization step. */
public enum OptimizationRule {
    CONSTANT_FOLDING,
    UNREACHABLE_CODE_ELIMINATION,
    CONSTANT_PROPAGATION,
    DEAD_ASSIGNMENT_ELIMINATION
}
