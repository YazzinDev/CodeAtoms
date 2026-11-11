package dev.yazzin.backend.pascal.domain.model.fragment;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentType;

/** Identifies Pascal source constructs and structural nodes in the complete parse-tree representation. */
public enum PascalFragmentType implements FragmentType {
    PASCAL_PROGRAM,
    PASCAL_VARIABLE_DECLARATION,
    PASCAL_GLOBAL_VARIABLE,
    PASCAL_LOCAL_VARIABLE,
    PASCAL_FUNCTION,
    PASCAL_PROCEDURE,
    PASCAL_PARAMETER,
    PASCAL_TYPE,
    PASCAL_STATEMENT_BLOCK,
    PASCAL_ASSIGNMENT,
    PASCAL_ASSIGNMENT_TARGET,
    PASCAL_IF_STATEMENT,
    PASCAL_WHILE_STATEMENT,
    PASCAL_WRITELN_STATEMENT,
    PASCAL_BINARY_EXPRESSION,
    PASCAL_UNARY_EXPRESSION,
    PASCAL_SUBROUTINE_CALL,
    PASCAL_VARIABLE_REFERENCE,
    PASCAL_INTEGER_CONSTANT,
    PASCAL_DOUBLE_CONSTANT,
    PASCAL_STRING_CONSTANT,
    PASCAL_BOOLEAN_CONSTANT,
    PASCAL_OPERATOR,
    PASCAL_SYNTAX
}
