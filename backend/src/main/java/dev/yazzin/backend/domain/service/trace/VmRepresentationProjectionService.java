package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.*;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/** Adds VM text mappings and direct containment using observed ranges and AST ancestry. */
public final class VmRepresentationProjectionService {
    /** Keeps one module's text unchanged and attaches all of its instruction and block fragments. */
    public Representation project(
            RenderedVmModule module,
            Representation ast,
            RepresentationId representationId,
            CollectedCompilation collected,
            TraceRelationBuilder relations) {
        String moduleName = module.module().moduleName();
        List<VmInstructionFragment> instructions = collected.vmInstructions().stream()
                .filter(instruction -> instruction.moduleName().equals(moduleName))
                .toList();
        List<VmBlock> blocks = collected.vmBlocks().stream()
                .filter(block -> block.instructions().moduleName().equals(moduleName))
                .toList();
        Map<FragmentId, FragmentId> blockParents = blockParents(ast, blocks, relations.relations());
        List<Fragment> fragments = new ArrayList<>();
        List<FragmentTextMapping> mappings = new ArrayList<>();
        appendBlocks(blocks, instructions, blockParents, fragments, mappings, relations);
        appendInstructions(instructions, blocks, blockParents, fragments, mappings, relations);
        FragmentId classId = ((TreeContent) ast.content()).roots().getFirst().fragmentId();
        for (VmBlock block : blocks) {
            if (!blockParents.containsKey(block.fragment().id())) {
                relations.add(RelationType.MAPS_TO, classId, block.fragment().id());
            }
        }
        TextContent content = new TextContent(module.text(), mappings);
        return new Representation(representationId, Stage.VM, 2, content, fragments, ast.sourceFile());
    }

    /** Selects the nearest AST ancestor that also emitted a VM block, including equal ranges. */
    private Map<FragmentId, FragmentId> blockParents(
            Representation ast, List<VmBlock> blocks, List<Relation> relations) {
        Set<FragmentId> astIds = ast.fragments().stream().map(Fragment::id).collect(Collectors.toSet());
        Set<FragmentId> blockIds =
                blocks.stream().map(block -> block.fragment().id()).collect(Collectors.toSet());
        Map<FragmentId, FragmentId> astParents = new HashMap<>();
        Map<FragmentId, FragmentId> blocksByAst = new HashMap<>();
        for (Relation relation : relations) {
            FragmentId source = relation.sources().iterator().next();
            FragmentId target = relation.targets().iterator().next();
            if (relation.type() == RelationType.CONTAINS && astIds.contains(source)) {
                astParents.put(target, source);
            }
            if (relation.type() == RelationType.MAPS_TO && astIds.contains(source) && blockIds.contains(target)) {
                blocksByAst.put(source, target);
            }
        }
        Map<FragmentId, FragmentId> parents = new HashMap<>();
        blocksByAst.forEach((astId, blockId) -> {
            FragmentId ancestor = astParents.get(astId);
            while (ancestor != null && !blocksByAst.containsKey(ancestor)) {
                ancestor = astParents.get(ancestor);
            }
            if (ancestor != null) parents.put(blockId, blocksByAst.get(ancestor));
        });
        return parents;
    }

    /** Converts half-open instruction ranges to inclusive text ranges without the final newline. */
    private void appendBlocks(
            List<VmBlock> blocks,
            List<VmInstructionFragment> instructions,
            Map<FragmentId, FragmentId> parents,
            List<Fragment> fragments,
            List<FragmentTextMapping> mappings,
            TraceRelationBuilder relations) {
        for (VmBlock block : blocks) {
            int first = block.instructions().startIndex();
            int last = block.instructions().endIndexExclusive() - 1;
            TextRange textRange = new TextRange(
                    instructions.get(first).textSpan().startOffset(),
                    instructions.get(last).textSpan().endOffset());
            FragmentTextMapping mapping =
                    new FragmentTextMapping(block.fragment().id(), List.of(textRange));
            fragments.add(block.fragment());
            mappings.add(mapping);
            FragmentId parent = parents.get(block.fragment().id());
            if (parent != null)
                relations.add(RelationType.CONTAINS, parent, block.fragment().id());
        }
    }

    /**
     * Assigns each instruction only to its deepest containing block, preserving instruction order.
     */
    private void appendInstructions(
            List<VmInstructionFragment> instructions,
            List<VmBlock> blocks,
            Map<FragmentId, FragmentId> parents,
            List<Fragment> fragments,
            List<FragmentTextMapping> mappings,
            TraceRelationBuilder relations) {
        for (int instructionIndex = 0; instructionIndex < instructions.size(); instructionIndex++) {
            VmInstructionFragment instruction = instructions.get(instructionIndex);
            TextRange textRange = new TextRange(
                    instruction.textSpan().startOffset(), instruction.textSpan().endOffset());
            FragmentTextMapping mapping =
                    new FragmentTextMapping(instruction.fragment().id(), List.of(textRange));
            fragments.add(instruction.fragment());
            mappings.add(mapping);
            FragmentId parent = instructionParent(instructionIndex, blocks, parents);
            relations.add(RelationType.CONTAINS, parent, instruction.fragment().id());
        }
    }

    /** AST depth resolves equal block ranges without depending on observation order. */
    private FragmentId instructionParent(
            int instructionIndex, List<VmBlock> blocks, Map<FragmentId, FragmentId> parents) {
        FragmentId deepest = null;
        int deepestDepth = -1;
        for (VmBlock block : blocks) {
            if (instructionIndex < block.instructions().startIndex()
                    || instructionIndex >= block.instructions().endIndexExclusive()) continue;
            int depth = depth(block.fragment().id(), parents);
            if (depth == deepestDepth) throw new IllegalStateException("Overlapping sibling VM blocks");
            if (depth > deepestDepth) {
                deepest = block.fragment().id();
                deepestDepth = depth;
            }
        }
        return Objects.requireNonNull(deepest, "VM instruction has no containing block");
    }

    /** Counts actual parent edges so equal text spans retain their structural order. */
    private int depth(FragmentId blockId, Map<FragmentId, FragmentId> parents) {
        int depth = 0;
        FragmentId ancestor = parents.get(blockId);
        while (ancestor != null) {
            depth++;
            ancestor = parents.get(ancestor);
        }
        return depth;
    }
}
