package dev.yazzin.backend.domain.model.shared.trace.representation.content;

import dev.yazzin.backend.domain.model.shared.trace.fragment.FragmentId;
import lombok.NonNull;

/** Associates a fragment with a one-based line number in a text representation. */
public record FragmentLineNumberMapping(@NonNull FragmentId fragmentId, int lineNumber) {}
