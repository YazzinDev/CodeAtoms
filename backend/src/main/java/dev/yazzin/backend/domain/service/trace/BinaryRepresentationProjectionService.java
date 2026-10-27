package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.Stage;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.BinaryInstructionFragment;
import dev.yazzin.backend.domain.observation.trace.CollectedCompilation;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Projects the shared machine-code document without assigning it to one source file. */
public final class BinaryRepresentationProjectionService {
    /** Uses observed word ranges and keeps ROM order unchanged for every file view. */
    public Representation project(CollectedCompilation collected) {
        List<Fragment> fragments = new ArrayList<>();
        List<FragmentTextMapping> mappings = new ArrayList<>();
        for (BinaryInstructionFragment observed : collected.binaryInstructions()) {
            fragments.add(observed.fragment());
            TextRange range = new TextRange(
                    observed.textSpan().startOffset(), observed.textSpan().endOffset());
            FragmentTextMapping mapping =
                    new FragmentTextMapping(observed.fragment().id(), List.of(range));
            mappings.add(mapping);
        }
        TextContent content =
                new TextContent(collected.binaryProgram().orElseThrow().text(), mappings);
        RepresentationId id = new RepresentationId("BINARY");
        return new Representation(id, Stage.BINARY, 4, content, fragments, Optional.empty());
    }
}
