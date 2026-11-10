package dev.yazzin.backend.nand2tetris.domain.model.fragment;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentType;

/** Fragment types for the Ast representation. */
public enum AstFragmentType implements FragmentType {
    CLASS_NODE,
    CLASS_VAR_DEC_NODE,
    SUBROUTINE_NODE,
    PARAMETER_NODE,
    VAR_DEC_NODE,
    LET_STATEMENT_NODE,
    IF_STATEMENT_NODE,
    WHILE_STATEMENT_NODE,
    DO_STATEMENT_NODE,
    RETURN_STATEMENT_NODE,
    STATEMENT_BLOCK_NODE,
    BINARY_EXPRESSION_NODE,
    UNARY_EXPRESSION_NODE,
    ARRAY_ACCESS_NODE,
    ASSIGNMENT_TARGET_NODE,
    SUBROUTINE_CALL_NODE,
    OPERATOR_NODE,
    VARIABLE_NODE,
    INTEGER_CONSTANT_NODE,
    VARIABLE_REFERENCE_NODE,
    STRING_CONSTANT_NODE,
    KEYWORD_CONSTANT_NODE
}
