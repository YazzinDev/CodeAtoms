package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmBootstrap;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Holds a compiler run's collected fragments, relations, instruction text spans and rendered JACK and VM documents.
 * Used to check individual stages and to build the trace after compilation succeeds.
 */
public record CompilationObservations(
        List<JackSourceFragment> jackSourceFragments,
        List<AstFragment> astFragments,
        List<AstFragment> optimizedAstFragments,
        List<OptimizedAstState> optimizedAstStates,
        List<OptimizedJackFragment> optimizedJackFragments,
        List<VmInstructionFragment> vmInstructions,
        Map<String, List<Fragment>> vmGroupFragmentsByModule,
        List<RenderedVmModule> renderedModules,
        Optional<VmBootstrap> vmBootstrap,
        Optional<Fragment> vmBootstrapRootFragment,
        List<Relation> relations,
        List<ObservedOptimizationRelation> optimizationRelations,
        List<HackBlockFragment> hackBlocks,
        List<HackInstructionFragment> hackInstructions,
        List<BinaryInstructionFragment> binaryInstructions,
        Map<BinaryInstruction, FragmentId> binaryLineAddressIds) {
    /** Copies the collections so later observer changes do not alter this snapshot. */
    public CompilationObservations {
        jackSourceFragments = List.copyOf(jackSourceFragments);
        astFragments = List.copyOf(astFragments);
        optimizedAstFragments = List.copyOf(optimizedAstFragments);
        optimizedAstStates = List.copyOf(optimizedAstStates);
        optimizedJackFragments = List.copyOf(optimizedJackFragments);
        vmInstructions = List.copyOf(vmInstructions);
        vmGroupFragmentsByModule = vmGroupFragmentsByModule.entrySet().stream()
                .collect(Collectors.toUnmodifiableMap(Map.Entry::getKey, entry -> List.copyOf(entry.getValue())));
        renderedModules = List.copyOf(renderedModules);
        relations = List.copyOf(relations);
        optimizationRelations = List.copyOf(optimizationRelations);
        hackBlocks = List.copyOf(hackBlocks);
        hackInstructions = List.copyOf(hackInstructions);
        binaryInstructions = List.copyOf(binaryInstructions);
        binaryLineAddressIds = Collections.unmodifiableMap(new IdentityHashMap<>(binaryLineAddressIds));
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
