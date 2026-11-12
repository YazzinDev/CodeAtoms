package dev.yazzin.backend.pascal.domain.model.fragment;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentType;

/** Identifies Jasmin documents and rendered template blocks in Pascal compilation traces. */
public enum JasminFragmentType implements FragmentType {
    JASMIN_DOCUMENT,
    JASMIN_PROGRAM,
    JASMIN_FIELD,
    JASMIN_METHOD,
    JASMIN_PARAMETER_TYPE,
    JASMIN_STATEMENT_BLOCK,
    JASMIN_ASSIGNMENT_BLOCK,
    JASMIN_RETURN,
    JASMIN_STORE_LOCAL,
    JASMIN_LOAD_LOCAL,
    JASMIN_STORE_GLOBAL,
    JASMIN_LOAD_GLOBAL,
    JASMIN_CONSTANT,
    JASMIN_INSTRUCTION,
    JASMIN_CAST,
    JASMIN_IF_BLOCK,
    JASMIN_WHILE_BLOCK,
    JASMIN_WRITELN_BLOCK,
    JASMIN_METHOD_CALL,
    JASMIN_COMPARISON,
    JASMIN_BINARY_EXPRESSION,
    JASMIN_CAST_EXPRESSION,
    JASMIN_UNARY_EXPRESSION,
    JASMIN_BOOLEAN_NOT
}
