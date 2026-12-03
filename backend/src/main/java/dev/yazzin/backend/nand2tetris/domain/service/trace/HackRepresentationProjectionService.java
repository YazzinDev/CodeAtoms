package dev.yazzin.backend.nand2tetris.domain.service.trace;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.HackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.*;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.representation.*;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.*;
import java.util.*;

/**
 * Builds the HACK representation for the complete program from Hack text and collected fragments.
 * The representation links its fragments to text ranges for display in the compilation trace.
 */
public final class HackRepresentationProjectionService {
    /**
     * Returns the HACK representation with the complete Hack text and ranges for instructions, fields and blocks.
     * It has no source filename because the text contains code from the complete program.
     */
    public Representation project(CollectedCompilation collectedCompilation) {
        List<Fragment> fragments = new ArrayList<>();
        List<FragmentTextMapping> mappings = new ArrayList<>();
        Map<HackInstruction, SourceSpan> spans =
                indexInstructionSpans(collectedCompilation.observations().hackInstructions());
        appendInstructions(collectedCompilation.observations().hackInstructions(), fragments, mappings);
        appendBlocks(collectedCompilation.observations().hackBlocks(), spans, fragments, mappings);
        TextContent content = new TextContent(
                collectedCompilation.hackProgram().orElseThrow().text(), mappings, List.of(), Optional.of("hack"));
        return new Representation(new RepresentationId("HACK"), "Hack", content, fragments, List.of());
    }

    /**
     * Maps each Hack instruction object to its full text range so block ranges can be calculated.
     * Object identity keeps separate occurrences of equal instructions apart.
     */
    private Map<HackInstruction, SourceSpan> indexInstructionSpans(List<HackInstructionFragment> instructions) {
        Map<HackInstruction, SourceSpan> spans = new IdentityHashMap<>();
        for (HackInstructionFragment observed : instructions) {
            // Use full instructions and labels. Their smaller fields must not replace the full text range.
            if (observed.fragment().type() == HackFragmentType.A_INSTRUCTION
                    || observed.fragment().type() == HackFragmentType.C_INSTRUCTION
                    || observed.fragment().type() == HackFragmentType.LABEL) {
                spans.put(observed.instruction(), observed.textSpan());
            }
        }
        return spans;
    }

    /**
     * Adds the collected Hack instruction and field fragments with their text ranges to the representation's lists.
     * This lets the viewer select a complete instruction or one of its parts.
     */
    private void appendInstructions(
            List<HackInstructionFragment> instructions, List<Fragment> fragments, List<FragmentTextMapping> mappings) {
        for (HackInstructionFragment observed : instructions) {
            fragments.add(observed.fragment());
            mappings.add(textMapping(observed.fragment(), observed.textSpan()));
        }
    }

    /**
     * Adds Hack block fragments and their calculated text ranges to the representation's lists.
     * A block lets the viewer select a group of Hack instructions together.
     */
    private void appendBlocks(
            List<HackBlockFragment> blocks,
            Map<HackInstruction, SourceSpan> spans,
            List<Fragment> fragments,
            List<FragmentTextMapping> mappings) {
        for (HackBlockFragment observed : blocks) {
            fragments.add(observed.fragment());
            mappings.add(textMapping(observed.fragment(), blockSpan(observed, spans)));
        }
    }

    /** Returns the block's text range from the start of its first instruction to the end of its last instruction. */
    private SourceSpan blockSpan(HackBlockFragment block, Map<HackInstruction, SourceSpan> spans) {
        SourceSpan first = spans.get(block.instructions().getFirst());
        SourceSpan last = spans.get(block.instructions().getLast());
        return new SourceSpan(first.startOffset(), last.endOffset());
    }

    /** Returns a text mapping that links the fragment ID to the given range, including its final character. */
    private FragmentTextMapping textMapping(Fragment fragment, SourceSpan span) {
        TextRange range = new TextRange(span.startOffset(), span.endOffset());
        return new FragmentTextMapping(fragment.id(), List.of(range));
    }
}
