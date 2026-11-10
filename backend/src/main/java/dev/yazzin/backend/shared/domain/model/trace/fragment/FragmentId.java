package dev.yazzin.backend.shared.domain.model.trace.fragment;

import lombok.NonNull;

public record FragmentId(@NonNull String value) {
    public FragmentId {
        if (value.isBlank()) {
            throw new IllegalArgumentException("value must not be blank");
        }
    }
}
