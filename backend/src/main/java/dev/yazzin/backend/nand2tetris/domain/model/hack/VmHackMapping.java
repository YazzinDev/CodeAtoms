package dev.yazzin.backend.nand2tetris.domain.model.hack;

import java.util.List;
import lombok.NonNull;

/** A VM header pattern and the literal Hack lines used to translate it. */
public record VmHackMapping(@NonNull String vm, @NonNull List<String> hack) {
    /** Prevents callers from changing a mapping while a compilation is using it. */
    public VmHackMapping {
        hack = List.copyOf(hack);
        if (vm.isBlank() || hack.isEmpty()) {
            throw new IllegalArgumentException("A mapping needs a VM pattern and Hack lines");
        }
    }
}
