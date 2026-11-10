package dev.yazzin.backend.nand2tetris.domain.model.fragment;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentType;

/** Fragment types for the Jack representation. */
public enum JackFragmentType implements FragmentType {
    CLASS,
    CLASS_VAR_DEC,
    FIELD_VARIABLE,
    STATIC_VARIABLE,
    SUBROUTINE,
    PARAMETER,
    LOCAL_VAR_DEC,
    LOCAL_VARIABLE,
    LET_STATEMENT,
    IF_STATEMENT,
    WHILE_STATEMENT,
    DO_STATEMENT,
    RETURN_STATEMENT,
    STATEMENT_BLOCK,
    BINARY_EXPRESSION,
    UNARY_EXPRESSION,
    ARRAY_ACCESS,
    ASSIGNMENT_TARGET,
    SUBROUTINE_CALL,
    INTEGER_CONSTANT,
    STRING_CONSTANT,
    KEYWORD_CONSTANT,
    VARIABLE_REFERENCE,
    OPERATOR
}
