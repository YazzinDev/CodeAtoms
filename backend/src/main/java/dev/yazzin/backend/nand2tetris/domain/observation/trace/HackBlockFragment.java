package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import java.util.List;
import lombok.NonNull;

/** Groups the instructions of one VM mapping or stack initialization in a trace fragment. */
public record HackBlockFragment(
        @NonNull Fragment fragment, @NonNull List<HackInstruction> instructions) {
    /** Keeps the instruction references stable so their rendered spans define the block range. */
    public HackBlockFragment {
        instructions = List.copyOf(instructions);
        if (instructions.isEmpty()) {
            throw new IllegalArgumentException("A Hack block fragment needs instructions");
        }
    }
}
