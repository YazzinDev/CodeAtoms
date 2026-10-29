package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Builds a VM representation for one compiled JACK class from its rendered VM text and collected fragments.
 * Links the existing block and instruction fragments to their ranges in the generated text.
 */
public final class VmRepresentationProjectionService {
    /** Returns a VM representation for one class with its generated text, instruction fragments and block fragments. */
    public Representation project(
            RenderedVmModule module,
            SourceDocument sourceDocument,
            RepresentationId representationId,
            int sequenceNumber,
            CompilationObservations compilationObservations) {
        String moduleName = module.module().moduleName();
        List<VmInstructionFragment> instructions = selectModuleInstructions(moduleName, compilationObservations);
        List<VmBlock> blocks = selectModuleBlocks(moduleName, compilationObservations);
        List<Fragment> fragments = new ArrayList<>();
        List<FragmentTextMapping> mappings = new ArrayList<>();
        appendBlocks(blocks, instructions, fragments, mappings);
        appendInstructions(instructions, fragments, mappings);
        TextContent content = new TextContent(module.text(), mappings);
        return new Representation(
                representationId,
                Stage.VM,
                sequenceNumber,
                content,
                fragments,
                Optional.of(sourceDocument.sourceFileName()));
    }

    /** Selects one module's instructions in output order so block indexes refer to the right instructions. */
    private List<VmInstructionFragment> selectModuleInstructions(
            String moduleName, CompilationObservations compilationObservations) {
        return compilationObservations.vmInstructions().stream()
                .filter(instruction -> instruction.moduleName().equals(moduleName))
                .toList();
    }

    /** Selects the VM blocks for the requested module. Their indexes refer to that module's instruction list. */
    private List<VmBlock> selectModuleBlocks(String moduleName, CompilationObservations compilationObservations) {
        return compilationObservations.vmBlocks().stream()
                .filter(block -> block.instructions().moduleName().equals(moduleName))
                .toList();
    }

    /** Adds the existing block fragments with text ranges covering their first through last instruction. */
    private void appendBlocks(
            List<VmBlock> blocks,
            List<VmInstructionFragment> instructions,
            List<Fragment> fragments,
            List<FragmentTextMapping> mappings) {
        for (VmBlock block : blocks) {
            fragments.add(block.fragment());
            mappings.add(blockTextMapping(block, instructions));
        }
    }

    /** Returns a block's text mapping from its first instruction to its last. The end instruction index is excluded. */
    private FragmentTextMapping blockTextMapping(VmBlock block, List<VmInstructionFragment> instructions) {
        int first = block.instructions().startIndex();
        int last = block.instructions().endIndexExclusive() - 1;
        TextRange range = new TextRange(
                instructions.get(first).textSpan().startOffset(),
                instructions.get(last).textSpan().endOffset());
        return new FragmentTextMapping(block.fragment().id(), List.of(range));
    }

    /** Adds the existing instruction fragments and their recorded text ranges in output order. */
    private void appendInstructions(
            List<VmInstructionFragment> instructions, List<Fragment> fragments, List<FragmentTextMapping> mappings) {
        for (VmInstructionFragment instruction : instructions) {
            fragments.add(instruction.fragment());
            mappings.add(instructionTextMapping(instruction));
        }
    }

    /** Returns the instruction's text mapping using the character range measured during rendering. */
    private FragmentTextMapping instructionTextMapping(VmInstructionFragment instruction) {
        TextRange range = new TextRange(
                instruction.textSpan().startOffset(), instruction.textSpan().endOffset());
        return new FragmentTextMapping(instruction.fragment().id(), List.of(range));
    }
}
