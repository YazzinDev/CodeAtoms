package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmBootstrap;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import java.util.List;
import java.util.Optional;

/**
 * Holds the fragments, relations and rendered JACK and VM documents reported so far by one compiler run.
 * Used to check individual stages and to build the trace after compilation succeeds.
 */
public record CompilationObservations(
        List<JackSourceFragment> jackSourceFragments,
        List<AstFragment> astFragments,
        List<AstFragment> optimizedAstFragments,
        List<OptimizedAstState> optimizedAstStates,
        List<OptimizedJackFragment> optimizedJackFragments,
        List<VmInstructionFragment> vmInstructions,
        List<VmBlock> vmBlocks,
        List<RenderedVmModule> renderedModules,
        Optional<VmBootstrap> vmBootstrap,
        Optional<Fragment> vmBootstrapRootFragment,
        List<Relation> relations,
        List<ObservedOptimizationRelation> optimizationRelations,
        List<HackBlockFragment> hackBlocks,
        List<HackInstructionFragment> hackInstructions,
        List<BinaryInstructionFragment> binaryInstructions) {
    /** Copies the lists so changes in the observer cannot change this result. */
    public CompilationObservations {
        jackSourceFragments = List.copyOf(jackSourceFragments);
        astFragments = List.copyOf(astFragments);
        optimizedAstFragments = List.copyOf(optimizedAstFragments);
        optimizedAstStates = List.copyOf(optimizedAstStates);
        optimizedJackFragments = List.copyOf(optimizedJackFragments);
        vmInstructions = List.copyOf(vmInstructions);
        vmBlocks = List.copyOf(vmBlocks);
        renderedModules = List.copyOf(renderedModules);
        relations = List.copyOf(relations);
        optimizationRelations = List.copyOf(optimizationRelations);
        hackBlocks = List.copyOf(hackBlocks);
        hackInstructions = List.copyOf(hackInstructions);
        binaryInstructions = List.copyOf(binaryInstructions);
    }
    /** Selects a class snapshot by identity because unchanged AST nodes can appear in several states. */
    public List<AstFragment> optimizedAstFragmentsFor(ClassNode classNodeToProject) {
        return optimizedAstStates.stream()
                .filter(state -> state.classNode() == classNodeToProject)
                .findFirst()
                .orElseThrow()
                .fragments();
    }
}
