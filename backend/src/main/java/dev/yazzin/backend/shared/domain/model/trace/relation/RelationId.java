package dev.yazzin.backend.shared.domain.model.trace.relation;

import lombok.NonNull;

public record RelationId(@NonNull String value) {
    public RelationId {
        if (value.isBlank()) {
            throw new IllegalArgumentException("value must not be blank");
        }
    }
}
