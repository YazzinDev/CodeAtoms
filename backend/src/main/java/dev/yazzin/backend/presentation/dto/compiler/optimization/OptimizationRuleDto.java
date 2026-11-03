package dev.yazzin.backend.presentation.dto.compiler.optimization;

/** Names the optimization rules accepted by the compilation HTTP boundary. */
public enum OptimizationRuleDto {
    CONSTANT_FOLDING,
    UNREACHABLE_CODE_ELIMINATION,
    CONSTANT_PROPAGATION,
    DEAD_ASSIGNMENT_ELIMINATION
}
