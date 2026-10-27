package dev.yazzin.backend.domain.model.compiler.hack;

import java.util.List;
import lombok.NonNull;

/** One shared assembly document and its ordered instruction blocks. */
public record RenderedHackProgram(
        @NonNull List<HackBlock> blocks, @NonNull String text, boolean bootstrapIncluded) {
    /** Records whether this assembly includes a complete program start. */
    public RenderedHackProgram {
        blocks = List.copyOf(blocks);
    }
}
