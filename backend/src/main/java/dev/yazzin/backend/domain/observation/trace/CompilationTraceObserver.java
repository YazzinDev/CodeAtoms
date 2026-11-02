package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.binary.BinaryInstruction;
import dev.yazzin.backend.domain.model.compiler.hack.*;
import dev.yazzin.backend.domain.model.compiler.jack.AstNodeTextSpan;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.optimization.AstNodeCorrespondence;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationStep;
import dev.yazzin.backend.domain.model.compiler.optimization.AstRewrite;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmBootstrap;
import dev.yazzin.backend.domain.model.compiler.vm.VmInstruction;
import dev.yazzin.backend.domain.model.trace.fragment.AstFragmentType;
import dev.yazzin.backend.domain.model.trace.fragment.BinaryFragmentType;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentType;
import dev.yazzin.backend.domain.model.trace.fragment.HackFragmentType;
import dev.yazzin.backend.domain.model.trace.fragment.JackFragmentType;
import dev.yazzin.backend.domain.model.trace.fragment.VmFragmentType;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.observation.compiler.*;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/** Collects compiler callbacks as fragments, relations and generated text for building a CompilationTrace. */
public final class CompilationTraceObserver implements CompilationObserver {
    private int nextFragmentIndex;
    private Optional<VmBootstrap> vmBootstrap = Optional.empty();
    private Optional<Fragment> vmBootstrapRootFragment = Optional.empty();
    private final Map<VmInstruction, FragmentId> vmIds = new IdentityHashMap<>();
    private final List<HackBlockFragment> hackBlocks = new ArrayList<>();
    private final List<PendingHackInstruction> hackInstructions = new ArrayList<>();
    private final Map<HackInstruction, SourceSpan> hackSpans = new IdentityHashMap<>();
    private final Map<HackInstruction, FragmentId> hackIds = new IdentityHashMap<>();
    private final Map<HackInstruction, Map<HackFragmentType, FragmentId>> hackFieldIds = new IdentityHashMap<>();
    private final List<PendingHackField> hackFields = new ArrayList<>();
    private final List<PendingBinaryField> binaryFields = new ArrayList<>();
    private final List<PendingBinaryInstruction> binaryInstructions = new ArrayList<>();
    private final Map<BinaryInstruction, SourceSpan> binarySpans = new IdentityHashMap<>();
    private final List<JackSourceFragment> jackSourceFragments = new ArrayList<>();
    private final List<AstFragment> astFragments = new ArrayList<>();
    private final List<AstFragment> optimizedAstFragments = new ArrayList<>();
    private final List<ObservedOptimizationRelation> optimizationRelations = new ArrayList<>();
    private final Map<ClassNode, List<AstFragment>> optimizedAstFragmentsByState = new IdentityHashMap<>();
    private final List<ClassNode> optimizedAstStateRoots = new ArrayList<>();
    private final List<OptimizedJackFragment> optimizedJackFragments = new ArrayList<>();
    private final List<PendingVmInstruction> vmInstructions = new ArrayList<>();
    private final List<VmBlock> vmBlocks = new ArrayList<>();
    private final List<RenderedVmModule> renderedModules = new ArrayList<>();
    private final List<Relation> relations = new ArrayList<>();
    private final Map<SourceOccurrence, FragmentId> sourceIds = new HashMap<>();
    private final Map<AstNode, FragmentId> astIds = new IdentityHashMap<>();
    private final Map<AstNode, AstNode> astParentNodes = new IdentityHashMap<>();
    private Map<AstNode, FragmentId> astFragmentIdsForGeneratedCode = astIds;
    private final Map<ClassNode, Map<AstNode, FragmentId>> optimizedStateIds = new IdentityHashMap<>();
    // Different instruction objects can have equal record values and still need separate ranges.
    private final Map<VmInstruction, SourceSpan> renderedSpans = new IdentityHashMap<>();

    /** Creates the JACK fragment. Adds parent CONTAINS child when a parent is present. */
    @Override
    public void jackSourceObserved(SourceOccurrence occurrence, Optional<SourceOccurrence> parent) {
        Fragment fragment = fragment("J_", occurrence.type());
        JackSourceFragment jackSourceFragment = new JackSourceFragment(fragment, occurrence);
        jackSourceFragments.add(jackSourceFragment);
        sourceIds.put(occurrence, fragment.id());
        // Add parent CONTAINS child only when the source observation has a parent.
        parent.ifPresent(sourceParent -> relate(RelationType.CONTAINS, sourceIds.get(sourceParent), fragment.id()));
    }

    /** Creates an AST fragment and connects it to its children, which have already been reported. */
    @Override
    public void astNodeCreated(AstNode node) {
        AstFragmentType type = astType(node);
        Fragment fragment = fragment("A_", type);
        AstFragment astFragment = new AstFragment(fragment, node);
        astFragments.add(astFragment);
        astIds.put(node, fragment.id());
        connectAstChildren(node, astIds);
    }

    /** Records direct AST containment and remembers parents for nesting the generated VM blocks. */
    private void connectAstChildren(AstNode parentNode, Map<AstNode, FragmentId> fragmentIdsByNode) {
        for (AstNode childNode : parentNode.children()) {
            astParentNodes.put(childNode, parentNode);
            relate(RelationType.CONTAINS, fragmentIdsByNode.get(parentNode), fragmentIdsByNode.get(childNode));
        }
    }

    /** Connects the JACK fragment to the AST fragment built from that source construct. */
    @Override
    public void jackSourceAssociatedWithAstNode(SourceOccurrence occurrence, AstNode node) {
        relate(RelationType.MAPS_TO, sourceIds.get(occurrence), astIds.get(node));
    }

    /** Creates separate fragments for OPTIMIZED_AST and connects them to the original AST fragments. */
    @Override
    public void unchangedAstOptimizationObserved() {
        Map<AstNode, FragmentId> finalAstIds = new IdentityHashMap<>();
        for (AstFragment original : astFragments) {
            Fragment optimized = fragment("OA_", original.fragment().type());
            AstFragment optimizedAstFragment = new AstFragment(optimized, original.node());
            collectOptimizedAstFragment(containingClass(original.node()), optimizedAstFragment);
            finalAstIds.put(original.node(), optimized.id());
            relate(RelationType.MAPS_TO, original.fragment().id(), optimized.id());
        }
        for (AstFragment original : astFragments) {
            connectAstChildren(original.node(), finalAstIds);
        }
        astFragmentIdsForGeneratedCode = finalAstIds;
        for (AstFragment original : astFragments) {
            if (original.node() instanceof ClassNode root) {
                optimizedStateIds.put(root, finalAstIds);
            }
        }
    }

    /** Finds the original class for an observed node using the AST containment recorded during construction. */
    private ClassNode containingClass(AstNode node) {
        AstNode ancestor = node;
        while (!(ancestor instanceof ClassNode)) {
            ancestor = Objects.requireNonNull(astParentNodes.get(ancestor));
        }
        return (ClassNode) ancestor;
    }

    /** Builds a separate fragment tree for every changed class state and for unchanged classes. */
    @Override
    public void astOptimizationsApplied(AstOptimizationResult optimizationResult) {
        Map<AstNode, FragmentId> finalIds = new IdentityHashMap<>();
        for (ClassNode originalClass : optimizationResult.originalClassNodes()) {
            List<AstOptimizationStep> classSteps = optimizationResult.steps().stream()
                    .filter(step -> step.originalClassNode().name().equals(originalClass.name()))
                    .toList();
            Map<AstNode, FragmentId> previousIds = astIds;
            if (classSteps.isEmpty()) {
                Map<AstNode, FragmentId> unchangedIds = collectOptimizedState(originalClass);
                connectUnchangedState(originalClass, previousIds, unchangedIds);
                finalIds.putAll(unchangedIds);
                continue;
            }
            for (AstOptimizationStep step : classSteps) {
                Map<AstNode, FragmentId> nextIds = collectOptimizedState(step.optimizedClassNode());
                for (AstNodeCorrespondence correspondence : step.nodeCorrespondences()) {
                    relate(
                            RelationType.MAPS_TO,
                            previousIds.get(correspondence.originalNode()),
                            nextIds.get(correspondence.resultingNode()));
                }
                RelationId optimizationRelationId = relateOptimization(step.rewrite(), previousIds, nextIds);
                optimizationRelations.add(new ObservedOptimizationRelation(step, optimizationRelationId));
                previousIds = nextIds;
            }
            finalIds.putAll(previousIds);
        }
        astFragmentIdsForGeneratedCode = finalIds;
    }

    /** Records every replacement root together, including an empty target set for removed statements. */
    private RelationId relateOptimization(
            AstRewrite rewrite,
            Map<AstNode, FragmentId> previousAstFragmentIds,
            Map<AstNode, FragmentId> resultingAstFragmentIds) {
        AstNode originalNode = rewrite.originalNode();
        FragmentId originalFragmentId = previousAstFragmentIds.get(originalNode);
        if (originalFragmentId == null) {
            throw new IllegalStateException("Original optimization node has no AST fragment");
        }

        List<? extends AstNode> replacementNodes = rewrite.replacementNodes();
        Set<FragmentId> replacementFragmentIds = findReplacementFragmentIds(replacementNodes, resultingAstFragmentIds);
        return relate(RelationType.OPTIMIZED_TO, Set.of(originalFragmentId), replacementFragmentIds);
    }

    /** Requires a fragment for every replacement so an optimization cannot lose a target in the trace. */
    private Set<FragmentId> findReplacementFragmentIds(
            List<? extends AstNode> replacementNodes, Map<AstNode, FragmentId> resultingAstFragmentIds) {
        Set<FragmentId> replacementFragmentIds = new HashSet<>();
        for (AstNode replacementNode : replacementNodes) {
            FragmentId replacementFragmentId = resultingAstFragmentIds.get(replacementNode);
            if (replacementFragmentId == null) {
                throw new IllegalStateException("Replacement node has no AST fragment");
            }
            replacementFragmentIds.add(replacementFragmentId);
        }
        return replacementFragmentIds;
    }

    /** Creates all fragments before connecting children so every edge has both endpoints. */
    private Map<AstNode, FragmentId> collectOptimizedState(ClassNode stateRoot) {
        Map<AstNode, FragmentId> ids = new IdentityHashMap<>();
        collectOptimizedStateNodes(stateRoot, stateRoot, ids);
        for (AstFragment optimizedAstFragment : optimizedAstFragmentsByState.get(stateRoot)) {
            connectAstChildren(optimizedAstFragment.node(), ids);
        }
        optimizedStateIds.put(stateRoot, ids);
        return ids;
    }

    /** Gives each occurrence a fresh fragment even when the AST object survives another state. */
    private void collectOptimizedStateNodes(AstNode node, ClassNode stateRoot, Map<AstNode, FragmentId> ids) {
        Fragment fragment = fragment("OA_", astType(node));
        AstFragment optimizedAstFragment = new AstFragment(fragment, node);
        collectOptimizedAstFragment(stateRoot, optimizedAstFragment);
        ids.put(node, fragment.id());
        for (AstNode child : node.children()) {
            collectOptimizedStateNodes(child, stateRoot, ids);
        }
    }

    /** Groups fragments by snapshot while preserving their original observation order. */
    private void collectOptimizedAstFragment(ClassNode stateRoot, AstFragment optimizedAstFragment) {
        optimizedAstFragments.add(optimizedAstFragment);
        if (!optimizedAstFragmentsByState.containsKey(stateRoot)) {
            optimizedAstStateRoots.add(stateRoot);
            optimizedAstFragmentsByState.put(stateRoot, new ArrayList<>());
        }
        optimizedAstFragmentsByState.get(stateRoot).add(optimizedAstFragment);
    }

    /** Copies state groups in observation order for a stable trace snapshot. */
    private List<OptimizedAstState> collectedOptimizedAstStates() {
        return optimizedAstStateRoots.stream()
                .map(root -> new OptimizedAstState(root, optimizedAstFragmentsByState.get(root)))
                .toList();
    }

    /** Connects an unchanged class to the corresponding original AST fragments. */
    private void connectUnchangedState(
            AstNode node, Map<AstNode, FragmentId> previousIds, Map<AstNode, FragmentId> nextIds) {
        relate(RelationType.MAPS_TO, previousIds.get(node), nextIds.get(node));
        for (AstNode child : node.children()) {
            connectUnchangedState(child, previousIds, nextIds);
        }
    }

    /** Creates and connects all OPTIMIZED_JACK fragments using the renderer's node ranges and parents. */
    @Override
    public void jackClassRendered(RenderedJackClass renderedJackClass) {
        Map<AstNode, FragmentId> finalIds = astFragmentIdsForGeneratedCode;
        astFragmentIdsForGeneratedCode =
                Objects.requireNonNull(optimizedStateIds.get(renderedJackClass.renderedClassNode()));
        Map<AstNode, FragmentId> jackFragmentIdsByNode = collectOptimizedJackFragments(renderedJackClass);
        connectOptimizedJackFragments(renderedJackClass, jackFragmentIdsByNode);
        astFragmentIdsForGeneratedCode = finalIds;
    }

    /** Collects every fragment before connecting parents because the renderer reports children before their parent. */
    private Map<AstNode, FragmentId> collectOptimizedJackFragments(RenderedJackClass renderedJackClass) {
        Map<AstNode, FragmentId> jackFragmentIdsByNode = new IdentityHashMap<>();
        for (AstNodeTextSpan nodeSpan : renderedJackClass.nodeSpans()) {
            FragmentId jackFragmentId = collectOptimizedJackFragment(renderedJackClass, nodeSpan);
            jackFragmentIdsByNode.put(nodeSpan.node(), jackFragmentId);
        }
        return jackFragmentIdsByNode;
    }

    /** Connects each rendered child to its parent within the same JACK document. The class root has no parent. */
    private void connectOptimizedJackFragments(
            RenderedJackClass renderedJackClass, Map<AstNode, FragmentId> jackFragmentIdsByNode) {
        for (AstNodeTextSpan nodeSpan : renderedJackClass.nodeSpans()) {
            nodeSpan.parentNode()
                    .ifPresent(parentNode -> relate(
                            RelationType.CONTAINS,
                            jackFragmentIdsByNode.get(parentNode),
                            jackFragmentIdsByNode.get(nodeSpan.node())));
        }
    }

    /** Keeps the rendered document with each fragment so different classes and optimization steps stay separate. */
    private FragmentId collectOptimizedJackFragment(RenderedJackClass renderedJackClass, AstNodeTextSpan nodeSpan) {
        FragmentId optimizedAstFragmentId = Objects.requireNonNull(astFragmentIdsForGeneratedCode.get(nodeSpan.node()));
        Fragment optimizedJackFragment = fragment("OJ_", jackType(nodeSpan.node()));
        optimizedJackFragments.add(new OptimizedJackFragment(
                optimizedJackFragment, renderedJackClass, optimizedAstFragmentId, nodeSpan.span()));
        relate(RelationType.MAPS_TO, optimizedAstFragmentId, optimizedJackFragment.id());
        return optimizedJackFragment.id();
    }

    /** Connects the AST fragment to the VM instruction it produces. */
    @Override
    public void vmInstructionEmitted(String moduleName, VmInstruction instruction, AstNode cause) {
        collectInstruction(moduleName, instruction, cause);
    }

    /** Stores a VM instruction without a direct AST mapping. Its containing VM block provides the AST connection. */
    @Override
    public void vmInstructionEmittedWithoutAstMapping(String moduleName, VmInstruction instruction) {
        collectUnmappedVmInstruction(moduleName, instruction);
    }

    /** Stores the VM instruction and connects its fragment to the AST node it represents. */
    private void collectInstruction(String moduleName, VmInstruction instruction, AstNode cause) {
        VmFragmentType type = vmType(instruction);
        Fragment fragment = fragment("V_", type);
        PendingVmInstruction pendingInstruction = new PendingVmInstruction(fragment, moduleName, instruction);
        vmInstructions.add(pendingInstruction);
        vmIds.put(instruction, fragment.id());
        relate(RelationType.MAPS_TO, astFragmentIdsForGeneratedCode.get(cause), fragment.id());
    }

    /** Creates a VM block fragment for an AST node and stores its instruction range. */
    @Override
    public void vmBlockEmitted(AstNode cause, VmInstructionRange instructions) {
        Fragment fragment = fragment("V_", VmFragmentType.VM_INSTRUCTION_BLOCK);
        VmBlock block = new VmBlock(fragment, cause, instructions);
        vmBlocks.add(block);
        relate(RelationType.MAPS_TO, astFragmentIdsForGeneratedCode.get(cause), fragment.id());
    }

    /** Stores the text range by instruction object so equal instructions keep separate ranges. */
    @Override
    public void vmInstructionRendered(VmInstruction instruction, SourceSpan span) {
        renderedSpans.put(instruction, span);
    }

    /** Stores the complete VM output and connects its project blocks and instructions before trace projection. */
    @Override
    public void vmModuleRendered(RenderedVmModule module) {
        renderedModules.add(module);
        collectVmModuleRelations(module);
    }

    /** Completes project VM relations once the module has all block ranges and rendered instructions. */
    private void collectVmModuleRelations(RenderedVmModule renderedVmModule) {
        List<VmBlock> moduleBlocks =
                selectVmModuleBlocks(renderedVmModule.module().moduleName());
        // OS and bootstrap modules have no AST blocks. Bootstrap containment is recorded when its code is prepared.
        if (moduleBlocks.isEmpty()) {
            return;
        }
        Map<FragmentId, FragmentId> blockParents = resolveVmBlockParents(moduleBlocks);
        connectVmBlocks(moduleBlocks, blockParents);
        connectVmInstructions(renderedVmModule, moduleBlocks, blockParents);
    }

    /** Selects only blocks whose instruction indexes refer to the completed module. */
    private List<VmBlock> selectVmModuleBlocks(String moduleName) {
        return vmBlocks.stream()
                .filter(block -> block.instructions().moduleName().equals(moduleName))
                .toList();
    }

    /** Uses AST ancestry to distinguish nested VM blocks, including blocks with identical instruction ranges. */
    private Map<FragmentId, FragmentId> resolveVmBlockParents(List<VmBlock> moduleBlocks) {
        Map<AstNode, FragmentId> blockIdsByAstNode = new IdentityHashMap<>();
        for (VmBlock block : moduleBlocks) {
            blockIdsByAstNode.put(block.sourceAstNode(), block.fragment().id());
        }
        Map<FragmentId, FragmentId> blockParents = new HashMap<>();
        for (VmBlock block : moduleBlocks) {
            AstNode ancestor = astParentNodes.get(block.sourceAstNode());
            while (ancestor != null && !blockIdsByAstNode.containsKey(ancestor)) {
                ancestor = astParentNodes.get(ancestor);
            }
            // A subroutine's outer block has no containing VM block.
            if (ancestor != null) {
                blockParents.put(block.fragment().id(), blockIdsByAstNode.get(ancestor));
            }
        }
        return blockParents;
    }

    /** Connects nested blocks to their immediate parent and maps class AST fragments to the outer blocks. */
    private void connectVmBlocks(List<VmBlock> moduleBlocks, Map<FragmentId, FragmentId> blockParents) {
        for (VmBlock block : moduleBlocks) {
            FragmentId parentBlockId = blockParents.get(block.fragment().id());
            // Outer blocks need a class mapping so selecting the class reaches every subroutine's VM output.
            if (parentBlockId == null) {
                relate(
                        RelationType.MAPS_TO,
                        findClassAstFragmentId(block.sourceAstNode()),
                        block.fragment().id());
            } else {
                relate(RelationType.CONTAINS, parentBlockId, block.fragment().id());
            }
        }
    }

    /** Finds the class containing a block's source node and uses the AST state selected for code generation. */
    private FragmentId findClassAstFragmentId(AstNode sourceAstNode) {
        AstNode ancestor = sourceAstNode;
        while (!(ancestor instanceof ClassNode)) {
            ancestor = Objects.requireNonNull(astParentNodes.get(ancestor), "VM block has no containing class AST");
        }
        return astFragmentIdsForGeneratedCode.get(ancestor);
    }

    /** Gives each VM instruction exactly one parent: the deepest block containing its instruction index. */
    private void connectVmInstructions(
            RenderedVmModule renderedVmModule, List<VmBlock> moduleBlocks, Map<FragmentId, FragmentId> blockParents) {
        List<VmInstruction> instructions = renderedVmModule.module().instructions();
        for (int instructionIndex = 0; instructionIndex < instructions.size(); instructionIndex++) {
            FragmentId parentBlockId = findVmInstructionParent(instructionIndex, moduleBlocks, blockParents);
            relate(RelationType.CONTAINS, parentBlockId, vmIds.get(instructions.get(instructionIndex)));
        }
    }

    /** Returns the most deeply nested block containing the instruction. Parent links distinguish blocks with equal ranges. */
    private FragmentId findVmInstructionParent(
            int instructionIndex, List<VmBlock> blocks, Map<FragmentId, FragmentId> parents) {
        FragmentId deepest = null;
        int deepestDepth = -1;
        for (VmBlock block : blocks) {
            if (instructionIndex < block.instructions().startIndex()
                    || instructionIndex >= block.instructions().endIndexExclusive()) {
                continue;
            }
            int depth = vmBlockDepth(block.fragment().id(), parents);
            if (depth == deepestDepth) {
                throw new IllegalStateException("Overlapping sibling VM blocks");
            }
            if (depth > deepestDepth) {
                deepest = block.fragment().id();
                deepestDepth = depth;
            }
        }
        return Objects.requireNonNull(deepest, "VM instruction has no containing block");
    }

    /** Counts how many parent blocks surround this block so instructions can be assigned to the innermost block. */
    private int vmBlockDepth(FragmentId blockId, Map<FragmentId, FragmentId> parents) {
        int depth = 0;
        FragmentId ancestor = parents.get(blockId);
        while (ancestor != null) {
            depth++;
            ancestor = parents.get(ancestor);
        }
        return depth;
    }

    /** Creates an OS VM fragment without claiming that it came from a submitted JACK file. */
    @Override
    public void vmLibraryInstructionEmitted(String moduleName, VmInstruction instruction) {
        collectUnmappedVmInstruction(moduleName, instruction);
    }

    /** Records each actual startup instruction for the later VM-to-Hack mappings. */
    @Override
    public void vmBootstrapPrepared(VmBootstrap bootstrap) {
        vmBootstrap = Optional.of(bootstrap);
        String moduleName = bootstrap.module().module().moduleName();
        List<VmInstruction> bootstrapInstructions = bootstrap.module().module().instructions();
        // The bootstrap block owns the VM instructions and maps to the generated stack setup.
        Fragment bootstrapRoot = fragment("V_", VmFragmentType.VM_INSTRUCTION_BLOCK);
        vmBootstrapRootFragment = Optional.of(bootstrapRoot);
        for (VmInstruction instruction : bootstrapInstructions) {
            collectUnmappedVmInstruction(moduleName, instruction);
            relate(RelationType.CONTAINS, bootstrapRoot.id(), vmIds.get(instruction));
        }
    }

    /** Stores a VM instruction without an AST mapping, for example an OS instruction or generated jump. */
    private void collectUnmappedVmInstruction(String moduleName, VmInstruction instruction) {
        Fragment fragment = fragment("V_", vmType(instruction));
        PendingVmInstruction pending = new PendingVmInstruction(fragment, moduleName, instruction);
        vmInstructions.add(pending);
        vmIds.put(instruction, fragment.id());
    }

    /** Connects the VM instruction to one Hack block containing all Hack instructions generated for it. */
    @Override
    public void hackMappingEmitted(VmInstruction cause, List<HackInstruction> instructions) {
        Fragment blockFragment = collectHackBlock(instructions);
        relate(RelationType.MAPS_TO, vmIds.get(cause), blockFragment.id());
    }

    /** Collects the Hack code that sets the initial stack pointer and connects it to the bootstrap VM block. */
    @Override
    public void hackStackInitializationEmitted(List<HackInstruction> instructions) {
        Fragment stackInitializationFragment = collectHackBlock(instructions);
        vmBootstrapRootFragment.ifPresent(
                bootstrapRoot -> relate(RelationType.MAPS_TO, bootstrapRoot.id(), stackInitializationFragment.id()));
    }

    /** Creates a Hack block and its instruction fragments, then connects the block to its instructions with CONTAINS. */
    private Fragment collectHackBlock(List<HackInstruction> instructions) {
        Fragment parent = fragment("H_", HackFragmentType.HACK_INSTRUCTION_BLOCK);
        HackBlockFragment observedBlock = new HackBlockFragment(parent, instructions);
        hackBlocks.add(observedBlock);
        for (HackInstruction instruction : instructions) {
            Fragment child = fragment("H_", hackType(instruction));
            PendingHackInstruction pending = new PendingHackInstruction(child, instruction);
            hackInstructions.add(pending);
            hackIds.put(instruction, child.id());
            relate(RelationType.CONTAINS, parent.id(), child.id());
            collectHackFields(instruction, child.id());
        }
        return parent;
    }

    /** Records only fields present in the rendered assembly instruction. */
    private void collectHackFields(HackInstruction instruction, FragmentId parent) {
        Map<HackFragmentType, FragmentId> fields = new HashMap<>();
        hackFieldIds.put(instruction, fields);
        // An A-instruction has an address value after the @ character.
        if (instruction instanceof HackInstruction.Address address) {
            addHackField(
                    instruction,
                    parent,
                    fields,
                    HackFragmentType.HACK_ADDRESS_VALUE,
                    1,
                    address.value().length());
        } else if (instruction instanceof HackInstruction.Compute compute) {
            // A destination appears only before an = character.
            int compStart =
                    compute.destination().isEmpty() ? 0 : compute.destination().length() + 1;
            if (!compute.destination().isEmpty()) {
                addHackField(
                        instruction,
                        parent,
                        fields,
                        HackFragmentType.HACK_DEST,
                        0,
                        compute.destination().length() - 1);
            }
            // Every C-instruction has a computation, even without a destination or jump.
            int compEnd = compStart + compute.computation().length() - 1;
            addHackField(instruction, parent, fields, HackFragmentType.HACK_COMP, compStart, compEnd);
            // A jump appears only after a semicolon.
            if (!compute.jump().isEmpty()) {
                addHackField(
                        instruction,
                        parent,
                        fields,
                        HackFragmentType.HACK_JUMP,
                        compEnd + 2,
                        compEnd + 1 + compute.jump().length());
            }
        }
        // Labels have no address, computation, destination or jump field.
    }

    /** Creates a Hack field fragment and records its start and end positions within the instruction text. */
    private void addHackField(
            HackInstruction instruction,
            FragmentId parent,
            Map<HackFragmentType, FragmentId> fields,
            HackFragmentType type,
            int start,
            int end) {
        Fragment field = fragment("H_", type);
        hackFields.add(new PendingHackField(field, instruction, start, end));
        fields.put(type, field.id());
        relate(RelationType.CONTAINS, parent, field.id());
    }

    /** Creates a binary field fragment and connects it to its instruction and the matching Hack field, if present. */
    private void addBinaryField(
            HackInstruction cause,
            BinaryInstruction instruction,
            FragmentId parent,
            BinaryFragmentType type,
            HackFragmentType sourceType,
            int start,
            int end) {
        Fragment field = fragment("B_", type);
        binaryFields.add(new PendingBinaryField(field, instruction, start, end));
        relate(RelationType.CONTAINS, parent, field.id());
        // The instruction object and field type identify the matching Hack fragment.
        FragmentId source = hackFieldIds.get(cause).get(sourceType);
        // Opcode bits and absent Hack fields have no source fragment to connect.
        if (source != null) {
            relate(RelationType.MAPS_TO, source, field.id());
        }
    }

    /** Uses the instruction variant to choose the text fragment type. */
    private HackFragmentType hackType(HackInstruction instruction) {
        return switch (instruction) {
            case HackInstruction.Address ignored -> HackFragmentType.A_INSTRUCTION;
            case HackInstruction.Compute ignored -> HackFragmentType.C_INSTRUCTION;
            case HackInstruction.Label ignored -> HackFragmentType.LABEL;
        };
    }

    /** Matches rendered ranges by object identity, including equal Hack instructions. */
    @Override
    public void hackInstructionRendered(HackInstruction instruction, SourceSpan span) {
        hackSpans.put(instruction, span);
    }

    /** Connects each machine word to the exact A or C instruction with MAPS_TO. */
    @Override
    public void binaryInstructionEmitted(HackInstruction cause, BinaryInstruction instruction) {
        Fragment fragment = fragment("B_", BinaryFragmentType.BINARY_INSTRUCTION);
        PendingBinaryInstruction pending = new PendingBinaryInstruction(fragment, instruction);
        binaryInstructions.add(pending);
        relate(RelationType.MAPS_TO, hackIds.get(cause), fragment.id());
        // Field offsets are inclusive positions within the 16-bit word.
        // The opcode has no matching text field in the Hack instruction.
        if (cause instanceof HackInstruction.Address) {
            addBinaryField(cause, instruction, fragment.id(), BinaryFragmentType.BINARY_OPCODE, null, 0, 0);
            addBinaryField(
                    cause,
                    instruction,
                    fragment.id(),
                    BinaryFragmentType.BINARY_ADDRESS_VALUE,
                    HackFragmentType.HACK_ADDRESS_VALUE,
                    1,
                    15);
        } else {
            // Destination and jump bits exist even when their Hack fields are absent.
            addBinaryField(cause, instruction, fragment.id(), BinaryFragmentType.BINARY_OPCODE, null, 0, 2);
            addBinaryField(
                    cause,
                    instruction,
                    fragment.id(),
                    BinaryFragmentType.BINARY_COMP,
                    HackFragmentType.HACK_COMP,
                    3,
                    9);
            addBinaryField(
                    cause,
                    instruction,
                    fragment.id(),
                    BinaryFragmentType.BINARY_DEST,
                    HackFragmentType.HACK_DEST,
                    10,
                    12);
            addBinaryField(
                    cause,
                    instruction,
                    fragment.id(),
                    BinaryFragmentType.BINARY_JUMP,
                    HackFragmentType.HACK_JUMP,
                    13,
                    15);
        }
    }

    /** Matches equal-valued words by identity so they retain their own text ranges. */
    @Override
    public void binaryInstructionRendered(BinaryInstruction instruction, SourceSpan span) {
        binarySpans.put(instruction, span);
    }

    /** Returns binary instruction and field fragments with their ranges in the generated binary text. */
    private List<BinaryInstructionFragment> renderedBinaryInstructions() {
        List<BinaryInstructionFragment> result = new ArrayList<>();
        for (PendingBinaryInstruction pending : binaryInstructions) {
            SourceSpan span = Objects.requireNonNull(binarySpans.get(pending.instruction()));
            BinaryInstructionFragment observed =
                    new BinaryInstructionFragment(pending.fragment(), pending.instruction(), span);
            result.add(observed);
        }
        for (PendingBinaryField field : binaryFields) {
            SourceSpan instructionSpan = Objects.requireNonNull(binarySpans.get(field.instruction()));
            SourceSpan span = new SourceSpan(
                    instructionSpan.startOffset() + field.start(), instructionSpan.startOffset() + field.end());
            result.add(new BinaryInstructionFragment(field.fragment(), field.instruction(), span));
        }
        return result;
    }

    /** Returns Hack instruction and field fragments with their ranges in the generated Hack text. */
    private List<HackInstructionFragment> renderedHackInstructions() {
        List<HackInstructionFragment> result = new ArrayList<>();
        for (PendingHackInstruction pending : hackInstructions) {
            SourceSpan span = Objects.requireNonNull(hackSpans.get(pending.instruction()));
            HackInstructionFragment observed =
                    new HackInstructionFragment(pending.fragment(), pending.instruction(), span);
            result.add(observed);
        }
        for (PendingHackField field : hackFields) {
            SourceSpan instructionSpan = Objects.requireNonNull(hackSpans.get(field.instruction()));
            SourceSpan span = new SourceSpan(
                    instructionSpan.startOffset() + field.start(), instructionSpan.startOffset() + field.end());
            result.add(new HackInstructionFragment(field.fragment(), field.instruction(), span));
        }
        return result;
    }

    /** Returns the observations recorded so far, with rendered ranges for the instructions and fields. */
    public CompilationObservations collectedObservations() {
        List<VmInstructionFragment> renderedInstructions = new ArrayList<>();
        for (PendingVmInstruction pending : vmInstructions) {
            SourceSpan textSpan = Objects.requireNonNull(renderedSpans.get(pending.instruction()));
            VmInstructionFragment instructionFragment = new VmInstructionFragment(
                    pending.fragment(), pending.moduleName(), pending.instruction(), textSpan);
            renderedInstructions.add(instructionFragment);
        }
        return new CompilationObservations(
                jackSourceFragments,
                astFragments,
                optimizedAstFragments,
                collectedOptimizedAstStates(),
                optimizedJackFragments,
                renderedInstructions,
                vmBlocks,
                renderedModules,
                vmBootstrap,
                vmBootstrapRootFragment,
                relations,
                optimizationRelations,
                hackBlocks,
                renderedHackInstructions(),
                renderedBinaryInstructions());
    }

    /** Selects the fragment type for each AST node. */
    private AstFragmentType astType(AstNode node) {
        return switch (node) {
            case ClassNode ignored -> AstFragmentType.CLASS_NODE;
            case SubroutineNode ignored -> AstFragmentType.SUBROUTINE_NODE;
            case VariableDeclarationNode declaration ->
                switch (declaration.variableSymbol().kind()) {
                    case FIELD, STATIC -> AstFragmentType.CLASS_VAR_DEC_NODE;
                    case ARGUMENT -> AstFragmentType.PARAMETER_NODE;
                    case LOCAL -> AstFragmentType.VAR_DEC_NODE;
                };
            case StatementBlockNode ignored -> AstFragmentType.STATEMENT_BLOCK_NODE;
            case LetStatementNode ignored -> AstFragmentType.LET_STATEMENT_NODE;
            case IfStatementNode ignored -> AstFragmentType.IF_STATEMENT_NODE;
            case WhileStatementNode ignored -> AstFragmentType.WHILE_STATEMENT_NODE;
            case DoStatementNode ignored -> AstFragmentType.DO_STATEMENT_NODE;
            case ReturnStatementNode ignored -> AstFragmentType.RETURN_STATEMENT_NODE;
            case AssignmentTargetNode ignored -> AstFragmentType.ASSIGNMENT_TARGET_NODE;
            case BinaryExpressionNode ignored -> AstFragmentType.BINARY_EXPRESSION_NODE;
            case UnaryExpressionNode ignored -> AstFragmentType.UNARY_EXPRESSION_NODE;
            case ArrayAccessNode ignored -> AstFragmentType.ARRAY_ACCESS_NODE;
            case SubroutineCallNode ignored -> AstFragmentType.SUBROUTINE_CALL_NODE;
            case OperatorNode ignored -> AstFragmentType.OPERATOR_NODE;
            case VariableReferenceNode ignored -> AstFragmentType.VARIABLE_REFERENCE_NODE;
            case IntegerLiteralNode ignored -> AstFragmentType.INTEGER_CONSTANT_NODE;
            case StringLiteralNode ignored -> AstFragmentType.STRING_CONSTANT_NODE;
            case KeywordConstantNode ignored -> AstFragmentType.KEYWORD_CONSTANT_NODE;
        };
    }

    /** Returns the JACK fragment type for the AST node, such as a declaration, statement or literal. */
    private JackFragmentType jackType(AstNode node) {
        return switch (node) {
            case ClassNode ignored -> JackFragmentType.CLASS;
            case SubroutineNode ignored -> JackFragmentType.SUBROUTINE;
            case VariableDeclarationNode declaration ->
                switch (declaration.variableSymbol().kind()) {
                    case FIELD -> JackFragmentType.FIELD_VARIABLE;
                    case STATIC -> JackFragmentType.STATIC_VARIABLE;
                    case ARGUMENT -> JackFragmentType.PARAMETER;
                    case LOCAL -> JackFragmentType.LOCAL_VARIABLE;
                };
            case StatementBlockNode ignored -> JackFragmentType.STATEMENT_BLOCK;
            case LetStatementNode ignored -> JackFragmentType.LET_STATEMENT;
            case IfStatementNode ignored -> JackFragmentType.IF_STATEMENT;
            case WhileStatementNode ignored -> JackFragmentType.WHILE_STATEMENT;
            case DoStatementNode ignored -> JackFragmentType.DO_STATEMENT;
            case ReturnStatementNode ignored -> JackFragmentType.RETURN_STATEMENT;
            case AssignmentTargetNode ignored -> JackFragmentType.ASSIGNMENT_TARGET;
            case BinaryExpressionNode ignored -> JackFragmentType.BINARY_EXPRESSION;
            case UnaryExpressionNode ignored -> JackFragmentType.UNARY_EXPRESSION;
            case ArrayAccessNode ignored -> JackFragmentType.ARRAY_ACCESS;
            case SubroutineCallNode ignored -> JackFragmentType.SUBROUTINE_CALL;
            case OperatorNode ignored -> JackFragmentType.OPERATOR;
            case VariableReferenceNode ignored -> JackFragmentType.VARIABLE_REFERENCE;
            case IntegerLiteralNode ignored -> JackFragmentType.INTEGER_CONSTANT;
            case StringLiteralNode ignored -> JackFragmentType.STRING_CONSTANT;
            case KeywordConstantNode ignored -> JackFragmentType.KEYWORD_CONSTANT;
        };
    }

    /** Selects the fragment type for each VM instruction. */
    private VmFragmentType vmType(VmInstruction instruction) {
        return switch (instruction) {
            case VmInstruction.Push ignored -> VmFragmentType.MEMORY_ACCESS_INSTRUCTION;
            case VmInstruction.Pop ignored -> VmFragmentType.MEMORY_ACCESS_INSTRUCTION;
            case VmInstruction.Arithmetic ignored -> VmFragmentType.ARITHMETIC_INSTRUCTION;
            case VmInstruction.Label ignored -> VmFragmentType.BRANCH_INSTRUCTION;
            case VmInstruction.Goto ignored -> VmFragmentType.BRANCH_INSTRUCTION;
            case VmInstruction.IfGoto ignored -> VmFragmentType.BRANCH_INSTRUCTION;
            case VmInstruction.Function ignored -> VmFragmentType.FUNCTION_CALL_INSTRUCTION;
            case VmInstruction.Call ignored -> VmFragmentType.FUNCTION_CALL_INSTRUCTION;
            case VmInstruction.Return ignored -> VmFragmentType.RETURN_INSTRUCTION;
        };
    }

    /** Creates a fragment with a unique ID within this compiler run. */
    private Fragment fragment(String prefix, FragmentType type) {
        FragmentId fragmentId = new FragmentId(prefix + nextFragmentIndex++);
        return new Fragment(fragmentId, type);
    }

    /** Adds a relation linking two fragments, such as CONTAINS for a parent and child or MAPS_TO for generated code. */
    private void relate(RelationType type, FragmentId source, FragmentId target) {
        relate(type, Set.of(source), Set.of(target));
    }

    /** Stores all endpoints in one relation so one optimization remains one trace event. */
    private RelationId relate(RelationType type, Set<FragmentId> sources, Set<FragmentId> targets) {
        RelationId relationId = new RelationId("R_" + relations.size());
        relations.add(new Relation(relationId, type, sources, targets));
        return relationId;
    }

    private record PendingHackField(Fragment fragment, HackInstruction instruction, int start, int end) {}

    private record PendingBinaryField(Fragment fragment, BinaryInstruction instruction, int start, int end) {}

    private record PendingHackInstruction(Fragment fragment, HackInstruction instruction) {}

    private record PendingBinaryInstruction(Fragment fragment, BinaryInstruction instruction) {}

    private record PendingVmInstruction(Fragment fragment, String moduleName, VmInstruction instruction) {}
}
