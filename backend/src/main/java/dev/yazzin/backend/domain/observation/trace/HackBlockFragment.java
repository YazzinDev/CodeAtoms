package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.nand2tetris.hack.HackInstruction;
import dev.yazzin.backend.domain.model.shared.trace.fragment.Fragment;
import java.util.List;
import lombok.NonNull;

/** Groups the instructions of one VM mapping or stack initialization in a trace fragment. */
public record HackBlockFragment(
        @NonNull Fragment fragment, @NonNull List<HackInstruction> instructions) {
    /** Keeps the instruction references stable so their rendered spans define the block range. */
    public HackBlockFragment {
        instructions = List.copyOf(instructions);
        if (instructions.isEmpty()) throw new IllegalArgumentException("A Hack block fragment needs instructions");
    }
}
