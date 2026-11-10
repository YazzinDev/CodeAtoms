package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.BinaryInstructionFragment;
import dev.yazzin.backend.domain.observation.trace.CompilationObservations;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.IntStream;

/**
 * Builds the trace's BINARY representation from the rendered binary text and collected fragments.
 * Links instruction and field fragments to text ranges and line addresses to their instruction's line.
 */
public final class BinaryRepresentationProjectionService {
    /** Returns the complete binary text with instruction, field and line address fragments. */
    public Representation project(
            RenderedBinaryProgram binaryProgram, CompilationObservations compilationObservations, int sequenceNumber) {
        List<Fragment> fragments = compilationObservations.binaryInstructions().stream()
                .map(BinaryInstructionFragment::fragment)
                .toList();
        TextContent content = projectText(binaryProgram, compilationObservations);
        RepresentationId id = new RepresentationId("BINARY");
        return new Representation(
                id, JackCompilationStages.BINARY, "Binary", sequenceNumber, content, fragments, List.of());
    }

    /** Maps binary instructions and fields to text ranges and their addresses to line numbers. */
    private TextContent projectText(
            RenderedBinaryProgram binaryProgram, CompilationObservations compilationObservations) {
        Set<FragmentId> lineAddressIds =
                Set.copyOf(compilationObservations.binaryLineAddressIds().values());
        List<FragmentTextMapping> fragmentTextMappings = compilationObservations.binaryInstructions().stream()
                .filter(observed -> !lineAddressIds.contains(observed.fragment().id()))
                .map(this::textMapping)
                .toList();
        List<FragmentLineNumberMapping> fragmentLineNumberMappings = IntStream.range(
                        0, binaryProgram.instructions().size())
                .mapToObj(index -> new FragmentLineNumberMapping(
                        compilationObservations
                                .binaryLineAddressIds()
                                .get(binaryProgram.instructions().get(index)),
                        index + 1))
                .toList();
        return new TextContent(
                binaryProgram.text(), fragmentTextMappings, fragmentLineNumberMappings, Optional.empty());
    }

    /** Links a binary instruction or field fragment to the text range measured during rendering. */
    private FragmentTextMapping textMapping(BinaryInstructionFragment observed) {
        TextRange range = new TextRange(
                observed.textSpan().startOffset(), observed.textSpan().endOffset());
        return new FragmentTextMapping(observed.fragment().id(), List.of(range));
    }
}
