package dev.yazzin.backend.shared.domain.model.trace.representation.content;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import lombok.NonNull;

/** Associates a fragment with a one-based line number in a text representation. */
public record FragmentLineNumberMapping(@NonNull FragmentId fragmentId, int lineNumber) {}
