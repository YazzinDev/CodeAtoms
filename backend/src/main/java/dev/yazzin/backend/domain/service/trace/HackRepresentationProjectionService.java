package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.hack.HackInstruction;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.HackFragmentType;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.*;
import java.util.*;

/**
 * Builds the HACK representation for the complete program from Hack text and collected fragments.
 * Also builds VM representations for OS code and bootstrap code that starts the program.
 * Each representation links its fragments to text ranges for display in the compilation trace.
 */
public final class HackRepresentationProjectionService {
    /**
     * Returns the HACK representation with the complete Hack text and ranges for instructions, fields and blocks.
     * It has no source filename because the text contains code from the complete program.
     */
    public Representation project(CollectedCompilation collectedCompilation, int sequenceNumber) {
        List<Fragment> fragments = new ArrayList<>();
        List<FragmentTextMapping> mappings = new ArrayList<>();
        Map<HackInstruction, SourceSpan> spans =
                indexInstructionSpans(collectedCompilation.observations().hackInstructions());
        appendInstructions(collectedCompilation.observations().hackInstructions(), fragments, mappings);
        appendBlocks(collectedCompilation.observations().hackBlocks(), spans, fragments, mappings);
        TextContent content =
                new TextContent(collectedCompilation.hackProgram().text(), mappings, List.of(), Optional.of("hack"));
        return new Representation(
                new RepresentationId("HACK"),
                JackCompilationStages.HACK,
                "Hack",
                sequenceNumber,
                content,
                fragments,
                List.of());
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

    /**
     * Returns a VM representation for one OS module using its VM text and collected instruction fragments.
     * The representation has no source filename because the OS code is not a submitted JACK file.
     */
    public Representation projectLibrary(
            RenderedVmModule module, CompilationObservations compilationObservations, int sequenceNumber) {
        RepresentationId id = new RepresentationId("VM_OS_" + module.module().moduleName());
        return projectSupportingVm(module, id, compilationObservations, false, sequenceNumber);
    }

    /**
     * Returns the VM_BOOTSTRAP representation for the VM code that starts the program.
     * Includes a fragment for the complete startup block as well as its individual instructions.
     */
    public Representation projectBootstrap(
            RenderedVmModule module, CompilationObservations compilationObservations, int sequenceNumber) {
        RepresentationId id = new RepresentationId("VM_BOOTSTRAP");
        return projectSupportingVm(module, id, compilationObservations, true, sequenceNumber);
    }

    /**
     * Builds an OS or bootstrap VM representation from the module's text and collected instruction ranges.
     * The bootstrap representation also includes the fragment for its complete startup block.
     */
    private Representation projectSupportingVm(
            RenderedVmModule module,
            RepresentationId id,
            CompilationObservations compilationObservations,
            boolean includeBootstrapRoot,
            int sequenceNumber) {
        List<Fragment> fragments = new ArrayList<>();
        List<FragmentTextMapping> mappings = new ArrayList<>();
        appendSupportingInstructions(module, compilationObservations.vmInstructions(), fragments, mappings);
        // Include the complete startup block only for bootstrap code, not for OS modules.
        if (includeBootstrapRoot) {
            appendBootstrapRoot(
                    module, compilationObservations.vmBootstrapRootFragment().orElseThrow(), fragments, mappings);
        }
        TextContent content = new TextContent(module.text(), mappings, List.of(), Optional.of("vm"));
        return new Representation(id, JackCompilationStages.VM, "VM", sequenceNumber, content, fragments, List.of());
    }

    /**
     * Selects the given VM module's instruction fragments and adds them with their text ranges to the output lists.
     * The collected instructions also contain other modules, which belong in separate representations.
     */
    private void appendSupportingInstructions(
            RenderedVmModule module,
            List<VmInstructionFragment> instructions,
            List<Fragment> fragments,
            List<FragmentTextMapping> mappings) {
        for (VmInstructionFragment observed : instructions) {
            // Skip instructions from other modules so their ranges are not attached to this module's text.
            if (!observed.moduleName().equals(module.module().moduleName())) continue;
            fragments.add(observed.fragment());
            mappings.add(textMapping(observed.fragment(), observed.textSpan()));
        }
    }

    /** Adds the bootstrap fragment with a range covering all startup VM text so it can be selected as one block. */
    private void appendBootstrapRoot(
            RenderedVmModule module,
            Fragment bootstrapRoot,
            List<Fragment> fragments,
            List<FragmentTextMapping> mappings) {
        fragments.add(bootstrapRoot);
        mappings.add(textMapping(bootstrapRoot, new SourceSpan(0, module.text().length() - 1)));
    }

    /** Returns a text mapping that links the fragment ID to the given range, including its final character. */
    private FragmentTextMapping textMapping(Fragment fragment, SourceSpan span) {
        TextRange range = new TextRange(span.startOffset(), span.endOffset());
        return new FragmentTextMapping(fragment.id(), List.of(range));
    }
}
