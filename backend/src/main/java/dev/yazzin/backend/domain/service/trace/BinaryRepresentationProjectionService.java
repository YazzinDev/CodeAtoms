package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.Stage;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.BinaryInstructionFragment;
import dev.yazzin.backend.domain.observation.trace.CollectedCompilation;
import java.util.List;
import java.util.Optional;

/**
 * Builds the trace's BINARY representation from the rendered binary text and collected fragments.
 * Links each fragment to its text range. The representation covers the complete program.
 */
public final class BinaryRepresentationProjectionService {
    /** Returns the BINARY representation with the complete binary text and collected instruction and field fragments. */
    public Representation project(CollectedCompilation collectedCompilation, int sequenceNumber) {
        List<Fragment> fragments = collectedCompilation.observations().binaryInstructions().stream()
                .map(BinaryInstructionFragment::fragment)
                .toList();
        TextContent content = projectText(collectedCompilation);
        RepresentationId id = new RepresentationId("BINARY");
        return new Representation(id, Stage.BINARY, sequenceNumber, content, fragments, Optional.empty());
    }

    /** Returns the generated binary text with fragment ranges, keeping instructions in their output order. */
    private TextContent projectText(CollectedCompilation collectedCompilation) {
        List<FragmentTextMapping> mappings = collectedCompilation.observations().binaryInstructions().stream()
                .map(this::textMapping)
                .toList();
        return new TextContent(collectedCompilation.binaryProgram().text(), mappings);
    }

    /** Links a binary instruction or field fragment to the text range measured during rendering. */
    private FragmentTextMapping textMapping(BinaryInstructionFragment observed) {
        TextRange range = new TextRange(
                observed.textSpan().startOffset(), observed.textSpan().endOffset());
        return new FragmentTextMapping(observed.fragment().id(), List.of(range));
    }
}
