package dev.yazzin.backend.domain.model.trace.fragment;

import lombok.NonNull;

public record Fragment(@NonNull FragmentId id, @NonNull FragmentType type) {}
