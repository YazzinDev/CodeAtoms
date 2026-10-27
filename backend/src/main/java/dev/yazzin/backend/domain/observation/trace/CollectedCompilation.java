package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmBootstrap;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import java.util.List;
import java.util.Optional;

/** Fragments, relations and rendered outputs collected for building the complete trace. */
public record CollectedCompilation(
        List<JackSourceFragment> jackSourceFragments,
        List<AstFragment> astFragments,
        List<VmInstructionFragment> vmInstructions,
        List<VmBlock> vmBlocks,
        List<RenderedVmModule> renderedModules,
        Optional<VmBootstrap> vmBootstrap,
        Optional<Fragment> vmBootstrapRootFragment,
        List<Relation> relations,
        List<HackBlockFragment> hackBlocks,
        List<HackInstructionFragment> hackInstructions,
        Optional<RenderedHackProgram> hackProgram,
        List<BinaryInstructionFragment> binaryInstructions,
        Optional<RenderedBinaryProgram> binaryProgram) {
    /** Copies the lists so changes in the observer cannot change this result. */
    public CollectedCompilation {
        jackSourceFragments = List.copyOf(jackSourceFragments);
        astFragments = List.copyOf(astFragments);
        vmInstructions = List.copyOf(vmInstructions);
        vmBlocks = List.copyOf(vmBlocks);
        renderedModules = List.copyOf(renderedModules);
        relations = List.copyOf(relations);
        hackBlocks = List.copyOf(hackBlocks);
        hackInstructions = List.copyOf(hackInstructions);
        binaryInstructions = List.copyOf(binaryInstructions);
    }
}
