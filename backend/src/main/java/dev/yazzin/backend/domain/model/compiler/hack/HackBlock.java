package dev.yazzin.backend.domain.model.compiler.hack;

import java.util.List;
import lombok.NonNull;

/** The instructions emitted for one VM command or for the program bootstrap. */
public record HackBlock(@NonNull List<HackInstruction> instructions) {
    /** Keeps each emitted block stable through rendering and observation. */
    public HackBlock {
        instructions = List.copyOf(instructions);
        if (instructions.isEmpty()) throw new IllegalArgumentException("A Hack block needs instructions");
    }
}
