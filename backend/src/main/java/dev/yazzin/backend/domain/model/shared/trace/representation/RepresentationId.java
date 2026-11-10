package dev.yazzin.backend.domain.model.shared.trace.representation;

import lombok.NonNull;

public record RepresentationId(@NonNull String value) {
    public RepresentationId {
        if (value.isBlank()) {
            throw new IllegalArgumentException("value must not be blank");
        }
    }
}
