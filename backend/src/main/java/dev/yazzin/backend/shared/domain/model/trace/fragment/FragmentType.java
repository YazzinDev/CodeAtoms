package dev.yazzin.backend.shared.domain.model.trace.fragment;

/** Identifies a fragment category supplied by a trace producer. */
public interface FragmentType {
    /** Returns the nonblank identifier used in the JSON response. */
    String name();
}
