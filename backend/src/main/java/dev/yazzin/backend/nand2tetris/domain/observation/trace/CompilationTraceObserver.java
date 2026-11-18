package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.BinaryFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.HackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.JackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.VmFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.hack.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.AstNodeTextSpan;
import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstNodeCorrespondence;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstRewrite;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmBootstrap;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.*;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentType;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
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
    private final Map<HackInstruction, FragmentId> hackAddressFieldIds = new IdentityHashMap<>();
    private final Map<HackInstruction, FragmentId> hackDestinationFieldIds = new IdentityHashMap<>();
    private final Map<HackInstruction, FragmentId> hackComputationFieldIds = new IdentityHashMap<>();
    private final Map<HackInstruction, FragmentId> hackJumpFieldIds = new IdentityHashMap<>();
    private final List<PendingHackField> hackFields = new ArrayList<>();
    private final List<PendingBinaryField> binaryFields = new ArrayList<>();
    private final List<PendingBinaryInstruction> binaryInstructions = new ArrayList<>();
    private final Map<BinaryInstruction, FragmentId> binaryLineAddressIds = new IdentityHashMap<>();
    private final Map<BinaryInstruction, SourceSpan> binarySpans = new IdentityHashMap<>();
    private final List<JackSourceFragment> jackSourceFragments = new ArrayList<>();
    private final List<AstFragment> astFragments = new ArrayList<>();
    private final List<AstFragment> optimizedAstFragments = new ArrayList<>();
    private final List<ObservedOptimizationRelation> optimizationRelations = new ArrayList<>();
    private final Map<ClassNode, List<AstFragment>> optimizedAstFragmentsByState = new IdentityHashMap<>();
    private final List<ClassNode> optimizedAstStateRoots = new ArrayList<>();
    private final List<OptimizedJackFragment> optimizedJackFragments = new ArrayList<>();
    private final List<PendingVmInstruction> vmInstructions = new ArrayList<>();
    private final Map<String, List<Fragment>> vmGroupFragmentsByModule = new HashMap<>();
    private final Map<AstNode, List<FragmentId>> vmFragmentsByAstNode = new IdentityHashMap<>();
    private final List<RenderedVmModule> renderedModules = new ArrayList<>();
    private final List<Relation> relations = new ArrayList<>();
    private final Map<SourceOccurrence, FragmentId> sourceIds = new HashMap<>();
    private final Map<AstNode, FragmentId> astIds = new IdentityHashMap<>();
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

    /** Connects each AST node to its immediate children within the same state. */
    private void connectAstChildren(AstNode parentNode, Map<AstNode, FragmentId> fragmentIdsByNode) {
        for (AstNode childNode : parentNode.children()) {
            relate(RelationType.CONTAINS, fragmentIdsByNode.get(parentNode), fragmentIdsByNode.get(childNode));
        }
    }

    /** Connects the JACK fragment to the AST fragment built from that source construct. */
    @Override
    public void jackSourceAssociatedWithAstNode(SourceOccurrence occurrence, AstNode node) {
        relate(RelationType.MAPS_TO, sourceIds.get(occurrence), astIds.get(node));
    }

    /** Builds a fragment tree for each changed state and keeps original fragments for unchanged classes. */
    @Override
    public void astOptimizationsApplied(AstOptimizationResult optimizationResult) {
        Map<AstNode, FragmentId> finalIds = new IdentityHashMap<>();
        finalIds.putAll(astIds);
        for (ClassNode originalClass : optimizationResult.originalClassNodes()) {
            List<AstOptimizationStep> classSteps = optimizationResult.steps().stream()
                    .filter(step -> step.originalClassNode().name().equals(originalClass.name()))
                    .toList();
            Map<AstNode, FragmentId> previousIds = astIds;
            if (classSteps.isEmpty()) {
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

    /** Collects a VM instruction under its source AST node and applies the rules for direct AST mappings. */
    @Override
    public void vmInstructionEmitted(String moduleName, VmInstruction instruction, AstNode sourceAstNode) {
        // Record the instruction and collect its fragment under the source AST node.
        collectVmInstruction(moduleName, instruction);
        FragmentId instructionFragmentId = vmIds.get(instruction);
        vmFragmentsByAstNode
                .computeIfAbsent(sourceAstNode, ignored -> new ArrayList<>())
                .add(instructionFragmentId);

        // Add a direct AST-to-instruction relation when the mapping rule allows it.
        if (shouldMapAstNodeToInstruction(instruction, sourceAstNode)) {
            relate(RelationType.MAPS_TO, astFragmentIdsForGeneratedCode.get(sourceAstNode), instructionFragmentId);
        }
    }

    /**
     * Returns whether this AST node receives a direct MAPS_TO relation to the instruction.
     * The containing VM group's relation provides AST context when this returns false.
     */
    private boolean shouldMapAstNodeToInstruction(VmInstruction instruction, AstNode sourceAstNode) {
        return switch (sourceAstNode) {
            case IntegerLiteralNode ignored -> true;
            case StringLiteralNode ignored -> true;
            case KeywordConstantNode ignored -> true;
            case VariableReferenceNode ignored -> true;
            case OperatorNode ignored -> true;
            case AssignmentTargetNode target -> target.arrayIndex().isEmpty();
            case SubroutineCallNode call ->
                call.receiver().isEmpty() && call.arguments().isEmpty();
            case ReturnStatementNode returned ->
                returned.returnExpression().isEmpty() && instruction instanceof VmInstruction.Return;
            default -> false;
        };
    }

    /** Creates a VM group when needed and connects it to the source AST fragment and its direct VM children. */
    @Override
    public void vmNodeTranslationCompleted(String moduleName, AstNode sourceAstNode) {
        // Collect this node's VM fragments and check whether they need a group.
        List<FragmentId> childFragmentIds = collectVmGroupChildIds(sourceAstNode);
        if (childFragmentIds.isEmpty()) {
            return;
        }
        // Keep groups for classes, subroutines, blocks and statements even with one VM child.
        // Other AST nodes need a group only when they have multiple VM children.
        if (!needsVmGroup(sourceAstNode, childFragmentIds.size())) {
            return;
        }

        // Create the VM group and register it for the module.
        Fragment groupFragment = fragment("V_", VmFragmentType.VM_INSTRUCTION_BLOCK);
        vmGroupFragmentsByModule
                .computeIfAbsent(moduleName, ignored -> new ArrayList<>())
                .add(groupFragment);

        // Map the AST node to the group and connect its VM children.
        relate(RelationType.MAPS_TO, astFragmentIdsForGeneratedCode.get(sourceAstNode), groupFragment.id());
        for (FragmentId childFragmentId : childFragmentIds) {
            relate(RelationType.CONTAINS, groupFragment.id(), childFragmentId);
        }

        // Store the completed group for the enclosing AST node.
        vmFragmentsByAstNode.put(sourceAstNode, List.of(groupFragment.id()));
    }

    /** Collects this node's instructions and its direct AST children's VM results as children of a VM group. */
    private List<FragmentId> collectVmGroupChildIds(AstNode sourceAstNode) {
        // Start with instructions emitted by this AST node itself.
        List<FragmentId> childFragmentIds =
                new ArrayList<>(vmFragmentsByAstNode.getOrDefault(sourceAstNode, List.of()));

        // Include the completed VM output of its direct AST children.
        for (AstNode childAstNode : sourceAstNode.children()) {
            childFragmentIds.addAll(vmFragmentsByAstNode.getOrDefault(childAstNode, List.of()));
        }
        return childFragmentIds;
    }

    /** Keeps selection groups for structural AST nodes and groups other nodes with multiple VM child fragments. */
    private boolean needsVmGroup(AstNode sourceAstNode, int vmChildFragmentCount) {
        return sourceAstNode instanceof ClassNode
                || sourceAstNode instanceof SubroutineNode
                || sourceAstNode instanceof StatementBlockNode
                || sourceAstNode instanceof StatementNode
                || vmChildFragmentCount > 1;
    }

    /** Stores the text range by instruction object so equal instructions keep separate ranges. */
    @Override
    public void vmInstructionRendered(VmInstruction instruction, SourceSpan span) {
        renderedSpans.put(instruction, span);
    }

    /** Stores one module's completed text alongside the instructions already observed during translation. */
    @Override
    public void vmModuleRendered(RenderedVmModule module) {
        renderedModules.add(module);
    }

    /** Creates an OS VM fragment without claiming that it came from a submitted JACK file. */
    @Override
    public void vmLibraryInstructionEmitted(String moduleName, VmInstruction instruction) {
        collectVmInstruction(moduleName, instruction);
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
            collectVmInstruction(moduleName, instruction);
            relate(RelationType.CONTAINS, bootstrapRoot.id(), vmIds.get(instruction));
        }
    }

    /** Records a VM instruction and its fragment for later relations and rendered text ranges. */
    private void collectVmInstruction(String moduleName, VmInstruction instruction) {
        Fragment fragment = fragment("V_", vmType(instruction));
        PendingVmInstruction pending = new PendingVmInstruction(fragment, moduleName, instruction);
        vmInstructions.add(pending);
        vmIds.put(instruction, fragment.id());
    }

    /** Links the VM instruction to the Hack code its mapping emits. */
    @Override
    public void hackMappingEmitted(VmInstruction cause, List<HackInstruction> instructions) {
        // An empty mapping output has no Hack range to select.
        if (instructions.isEmpty()) {
            return;
        }

        // A single instruction already provides the complete output range.
        Fragment hackOutputFragment = instructions.size() == 1
                ? collectHackInstruction(instructions.getFirst())
                : collectHackBlock(instructions);
        relate(RelationType.MAPS_TO, vmIds.get(cause), hackOutputFragment.id());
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
        Fragment blockFragment = fragment("H_", HackFragmentType.HACK_INSTRUCTION_BLOCK);
        HackBlockFragment observedBlock = new HackBlockFragment(blockFragment, instructions);
        hackBlocks.add(observedBlock);
        for (HackInstruction instruction : instructions) {
            Fragment instructionFragment = collectHackInstruction(instruction);
            relate(RelationType.CONTAINS, blockFragment.id(), instructionFragment.id());
        }
        return blockFragment;
    }

    /** Registers one Hack instruction and its fields for rendering and binary provenance. */
    private Fragment collectHackInstruction(HackInstruction instruction) {
        Fragment instructionFragment = fragment("H_", hackType(instruction));
        PendingHackInstruction pendingInstruction = new PendingHackInstruction(instructionFragment, instruction);
        hackInstructions.add(pendingInstruction);
        hackIds.put(instruction, instructionFragment.id());
        collectHackFields(instruction, instructionFragment.id());
        return instructionFragment;
    }

    /** Records only fields present in the rendered assembly instruction. */
    private void collectHackFields(HackInstruction instruction, FragmentId parent) {
        // An A-instruction has an address value after the @ character.
        if (instruction instanceof HackInstruction.Address address) {
            FragmentId addressFieldId = collectHackField(
                    instruction,
                    parent,
                    HackFragmentType.HACK_ADDRESS_VALUE,
                    1,
                    address.value().length());
            hackAddressFieldIds.put(instruction, addressFieldId);
        } else if (instruction instanceof HackInstruction.Compute compute) {
            // A destination appears only before an = character.
            int compStart =
                    compute.destination().isEmpty() ? 0 : compute.destination().length() + 1;
            if (!compute.destination().isEmpty()) {
                FragmentId destinationFieldId = collectHackField(
                        instruction,
                        parent,
                        HackFragmentType.HACK_DEST,
                        0,
                        compute.destination().length() - 1);
                hackDestinationFieldIds.put(instruction, destinationFieldId);
            }
            // Every C-instruction has a computation, even without a destination or jump.
            int compEnd = compStart + compute.computation().length() - 1;
            FragmentId computationFieldId =
                    collectHackField(instruction, parent, HackFragmentType.HACK_COMP, compStart, compEnd);
            hackComputationFieldIds.put(instruction, computationFieldId);
            // A jump appears only after a semicolon.
            if (!compute.jump().isEmpty()) {
                FragmentId jumpFieldId = collectHackField(
                        instruction,
                        parent,
                        HackFragmentType.HACK_JUMP,
                        compEnd + 2,
                        compEnd + 1 + compute.jump().length());
                hackJumpFieldIds.put(instruction, jumpFieldId);
            }
        }
        // Labels have no address, computation, destination or jump field.
    }

    /** Collects a Hack field fragment and returns its ID for matching binary fields. */
    private FragmentId collectHackField(
            HackInstruction instruction, FragmentId parent, HackFragmentType type, int start, int end) {
        Fragment field = fragment("H_", type);
        hackFields.add(new PendingHackField(field, instruction, start, end));
        relate(RelationType.CONTAINS, parent, field.id());
        return field.id();
    }

    /** Creates a binary field fragment and connects it to its instruction and the matching Hack field, if present. */
    private void addBinaryField(
            BinaryInstruction instruction,
            FragmentId parent,
            BinaryFragmentType type,
            FragmentId hackFieldId,
            int start,
            int end) {
        Fragment field = fragment("B_", type);
        binaryFields.add(new PendingBinaryField(field, instruction, start, end));
        relate(RelationType.CONTAINS, parent, field.id());
        // Opcode bits and absent Hack fields have no source fragment to connect.
        if (hackFieldId != null) {
            relate(RelationType.MAPS_TO, hackFieldId, field.id());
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

    /** Maps a Hack label to the address fragment of its target binary instruction. */
    @Override
    public void binaryLabelTargetResolved(HackInstruction.Label label, BinaryInstruction targetInstruction) {
        relate(RelationType.MAPS_TO, hackIds.get(label), binaryLineAddressIds.get(targetInstruction));
    }

    /** Connects each machine word to the exact A or C instruction with MAPS_TO. */
    @Override
    public void binaryInstructionEmitted(HackInstruction cause, BinaryInstruction instruction) {
        Fragment fragment = fragment("B_", BinaryFragmentType.BINARY_INSTRUCTION);
        PendingBinaryInstruction pending = new PendingBinaryInstruction(fragment, instruction);
        binaryInstructions.add(pending);
        relate(RelationType.MAPS_TO, hackIds.get(cause), fragment.id());
        collectBinaryLineAddress(instruction);
        // Field offsets are inclusive positions within the 16-bit word.
        // The opcode has no matching text field in the Hack instruction.
        if (cause instanceof HackInstruction.Address) {
            addBinaryField(instruction, fragment.id(), BinaryFragmentType.BINARY_OPCODE, null, 0, 0);
            addBinaryField(
                    instruction,
                    fragment.id(),
                    BinaryFragmentType.BINARY_ADDRESS_VALUE,
                    hackAddressFieldIds.get(cause),
                    1,
                    15);
        } else {
            // Destination and jump bits exist even when their Hack fields are absent.
            addBinaryField(instruction, fragment.id(), BinaryFragmentType.BINARY_OPCODE, null, 0, 2);
            addBinaryField(
                    instruction,
                    fragment.id(),
                    BinaryFragmentType.BINARY_COMP,
                    hackComputationFieldIds.get(cause),
                    3,
                    9);
            addBinaryField(
                    instruction,
                    fragment.id(),
                    BinaryFragmentType.BINARY_DEST,
                    hackDestinationFieldIds.get(cause),
                    10,
                    12);
            addBinaryField(
                    instruction, fragment.id(), BinaryFragmentType.BINARY_JUMP, hackJumpFieldIds.get(cause), 13, 15);
        }
    }

    /** Gives each binary instruction an address fragment displayed at its line number. */
    private void collectBinaryLineAddress(BinaryInstruction instruction) {
        Fragment addressFragment = fragment("B_", BinaryFragmentType.BINARY_LINE_ADDRESS);
        binaryLineAddressIds.put(instruction, addressFragment.id());
        PendingBinaryInstruction pendingAddress = new PendingBinaryInstruction(addressFragment, instruction);
        binaryInstructions.add(pendingAddress);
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

    /**
     * Assembles the collected fragments, relations and rendered output for trace projection.
     * All collected VM, Hack and binary instructions must already have recorded text spans.
     */
    public CompilationObservations assembleCompilationObservations() {
        return new CompilationObservations(
                jackSourceFragments,
                astFragments,
                optimizedAstFragments,
                collectedOptimizedAstStates(),
                optimizedJackFragments,
                assembleVmInstructionFragments(),
                vmGroupFragmentsByModule,
                renderedModules,
                vmBootstrap,
                vmBootstrapRootFragment,
                relations,
                optimizationRelations,
                hackBlocks,
                renderedHackInstructions(),
                renderedBinaryInstructions(),
                binaryLineAddressIds);
    }

    /** Combines VM instruction fragments with the text spans recorded by the renderer. */
    private List<VmInstructionFragment> assembleVmInstructionFragments() {
        List<VmInstructionFragment> instructionFragments = new ArrayList<>();
        for (PendingVmInstruction pendingInstruction : vmInstructions) {
            SourceSpan textSpan = Objects.requireNonNull(renderedSpans.get(pendingInstruction.instruction()));
            VmInstructionFragment instructionFragment = new VmInstructionFragment(
                    pendingInstruction.fragment(),
                    pendingInstruction.moduleName(),
                    pendingInstruction.instruction(),
                    textSpan);
            instructionFragments.add(instructionFragment);
        }
        return instructionFragments;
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
