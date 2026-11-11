package dev.yazzin.backend.pascal.domain.observation.trace;

import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import lombok.NonNull;

/** Links a collected fragment to its inclusive range in Pascal source or rendered Jasmin text. */
public record PascalTextFragment(
        @NonNull Fragment fragment, @NonNull SourceSpan span) {}
