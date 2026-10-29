package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.binary.BinaryInstruction;
import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.*;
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
import dev.yazzin.backend.domain.model.trace.fragment.VmFragmentType;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.observation.compiler.*;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/** Creates and connects fragments from JACK through binary during one compiler run. */
public final class CompilationTraceObserver implements CompilationObserver {
    private int nextFragmentIndex;
    private Optional<VmBootstrap> vmBootstrap = Optional.empty();
    private Optional<Fragment> vmBootstrapRootFragment = Optional.empty();
    private final Map<VmInstruction, FragmentId> vmIds = new IdentityHashMap<>();
    private final List<HackBlockFragment> hackBlocks = new ArrayList<>();
    private final List<PendingHackInstruction> hackInstructions = new ArrayList<>();
    private final Map<HackInstruction, SourceSpan> hackSpans = new IdentityHashMap<>();
    private Optional<RenderedHackProgram> hackProgram = Optional.empty();
    private final Map<HackInstruction, FragmentId> hackIds = new IdentityHashMap<>();
    private final Map<HackInstruction, Map<HackFragmentType, FragmentId>> hackFieldIds = new IdentityHashMap<>();
    private final List<PendingHackField> hackFields = new ArrayList<>();
    private final List<PendingBinaryField> binaryFields = new ArrayList<>();
    private final List<PendingBinaryInstruction> binaryInstructions = new ArrayList<>();
    private final Map<BinaryInstruction, SourceSpan> binarySpans = new IdentityHashMap<>();
    private Optional<RenderedBinaryProgram> binaryProgram = Optional.empty();
    private final List<JackSourceFragment> jackSourceFragments = new ArrayList<>();
    private final List<AstFragment> astFragments = new ArrayList<>();
    private final List<PendingVmInstruction> vmInstructions = new ArrayList<>();
    private final List<VmBlock> vmBlocks = new ArrayList<>();
    private final List<RenderedVmModule> renderedModules = new ArrayList<>();
    private final List<Relation> relations = new ArrayList<>();
    private final Map<SourceOccurrence, FragmentId> sourceIds = new HashMap<>();
    private final Map<AstNode, FragmentId> astIds = new IdentityHashMap<>();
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

    /** Creates an AST fragment and remembers the node object for later mappings. */
    @Override
    public void astNodeCreated(AstNode node) {
        AstFragmentType type = astType(node);
        Fragment fragment = fragment("A_", type);
        AstFragment astFragment = new AstFragment(fragment, node);
        astFragments.add(astFragment);
        astIds.put(node, fragment.id());
    }

    /** Connects the JACK fragment to the AST fragment built from that source construct. */
    @Override
    public void jackSourceAssociatedWithAstNode(SourceOccurrence occurrence, AstNode node) {
        relate(RelationType.MAPS_TO, sourceIds.get(occurrence), astIds.get(node));
    }

    /** Connects the AST fragment to the VM instruction it produces. */
    @Override
    public void vmInstructionEmitted(String moduleName, VmInstruction instruction, AstNode cause) {
        collectInstruction(moduleName, instruction, cause);
    }

    /** Structural instructions inherit their source context through the containing VM block. */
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
        relate(RelationType.MAPS_TO, astIds.get(cause), fragment.id());
    }

    /** Creates a VM block fragment for an AST node and stores its instruction range. */
    @Override
    public void vmBlockEmitted(AstNode cause, VmInstructionRange instructions) {
        Fragment fragment = fragment("V_", VmFragmentType.VM_INSTRUCTION_BLOCK);
        VmBlock block = new VmBlock(fragment, instructions);
        vmBlocks.add(block);
        relate(RelationType.MAPS_TO, astIds.get(cause), fragment.id());
    }

    /** Stores the text range by instruction object so equal instructions keep separate ranges. */
    @Override
    public void vmInstructionRendered(VmInstruction instruction, SourceSpan span) {
        renderedSpans.put(instruction, span);
    }

    /** Stores the complete VM output for later trace assembly. */
    @Override
    public void vmModuleRendered(RenderedVmModule module) {
        renderedModules.add(module);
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

    /** Stores an instruction whose AST context comes from a containing VM block or no AST exists. */
    private void collectUnmappedVmInstruction(String moduleName, VmInstruction instruction) {
        Fragment fragment = fragment("V_", vmType(instruction));
        PendingVmInstruction pending = new PendingVmInstruction(fragment, moduleName, instruction);
        vmInstructions.add(pending);
        vmIds.put(instruction, fragment.id());
    }

    /** A VM instruction translates to the whole Hack block, not each line on its own. */
    @Override
    public void hackMappingEmitted(VmInstruction cause, List<HackInstruction> instructions) {
        Fragment blockFragment = collectHackBlock(instructions);
        relate(RelationType.MAPS_TO, vmIds.get(cause), blockFragment.id());
    }

    /** Collects stack initialization without inventing a standard VM instruction for it. */
    @Override
    public void hackStackInitializationEmitted(List<HackInstruction> instructions) {
        Fragment stackInitializationFragment = collectHackBlock(instructions);
        vmBootstrapRootFragment.ifPresent(
                bootstrapRoot -> relate(RelationType.MAPS_TO, bootstrapRoot.id(), stackInitializationFragment.id()));
    }

    /** Adds block CONTAINS instruction so each line inherits its block's mapping as context. */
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

    /** Keeps field offsets relative to the renderer's instruction range. */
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

    /** Connects each machine field to its instruction and any matching assembly field. */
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
        if (source != null) relate(RelationType.MAPS_TO, source, field.id());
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

    /** Keeps the shared output for the Hack representation. */
    @Override
    public void hackProgramRendered(RenderedHackProgram program) {
        hackProgram = Optional.of(program);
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

    /** Stores the shared machine-code document for trace projection. */
    @Override
    public void binaryProgramRendered(RenderedBinaryProgram program) {
        binaryProgram = Optional.of(program);
    }

    /** Joins binary fragments with the ranges measured by their renderer. */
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

    /** Joins each Hack fragment with its rendered character range. */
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

    /** Returns a snapshot with the rendered text range for each emitted instruction. */
    public CollectedCompilation collectedCompilation() {
        List<VmInstructionFragment> renderedInstructions = new ArrayList<>();
        for (PendingVmInstruction pending : vmInstructions) {
            SourceSpan textSpan = Objects.requireNonNull(renderedSpans.get(pending.instruction()));
            VmInstructionFragment instructionFragment = new VmInstructionFragment(
                    pending.fragment(), pending.moduleName(), pending.instruction(), textSpan);
            renderedInstructions.add(instructionFragment);
        }
        return new CollectedCompilation(
                jackSourceFragments,
                astFragments,
                renderedInstructions,
                vmBlocks,
                renderedModules,
                vmBootstrap,
                vmBootstrapRootFragment,
                relations,
                hackBlocks,
                renderedHackInstructions(),
                hackProgram,
                renderedBinaryInstructions(),
                binaryProgram);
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

    /** Adds a structural or transformation relation between two fragment IDs. */
    private void relate(RelationType type, FragmentId source, FragmentId target) {
        RelationId relationId = new RelationId("R_" + relations.size());
        Relation relation = new Relation(relationId, type, Set.of(source), Set.of(target));
        relations.add(relation);
    }

    private record PendingHackField(Fragment fragment, HackInstruction instruction, int start, int end) {}

    private record PendingBinaryField(Fragment fragment, BinaryInstruction instruction, int start, int end) {}

    private record PendingHackInstruction(Fragment fragment, HackInstruction instruction) {}

    private record PendingBinaryInstruction(Fragment fragment, BinaryInstruction instruction) {}

    private record PendingVmInstruction(Fragment fragment, String moduleName, VmInstruction instruction) {}
}
