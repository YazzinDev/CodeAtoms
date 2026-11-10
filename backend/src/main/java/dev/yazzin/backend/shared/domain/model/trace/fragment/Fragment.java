package dev.yazzin.backend.shared.domain.model.trace.fragment;

import lombok.NonNull;

public record Fragment(@NonNull FragmentId id, @NonNull FragmentType type) {
    public Fragment {
        String fragmentTypeName = type.name();
        if (fragmentTypeName == null || fragmentTypeName.isBlank()) {
            throw new IllegalArgumentException("fragment type name must not be blank");
        }
    }
}
