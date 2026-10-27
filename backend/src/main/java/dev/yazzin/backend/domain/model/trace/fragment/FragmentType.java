package dev.yazzin.backend.domain.model.trace.fragment;

/** Common type for JACK, AST, VM, Hack and binary fragment categories. */
public sealed interface FragmentType
        permits JackFragmentType, AstFragmentType, VmFragmentType, HackFragmentType, BinaryFragmentType {
    /** Returns the enum name used in the JSON response. */
    String name();
}
