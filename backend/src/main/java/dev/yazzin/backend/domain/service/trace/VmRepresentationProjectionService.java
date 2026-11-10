package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.*;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Builds a VM representation for one compiled JACK class from its rendered instructions and fragment hierarchy.
 * Groups retain separate text ranges when other code lies between their instructions.
 */
public final class VmRepresentationProjectionService {
    /** Returns one class's VM text with instruction ranges and group ranges derived from direct containment. */
    public Representation project(
            RenderedVmModule module,
            SourceDocument sourceDocument,
            RepresentationId representationId,
            int sequenceNumber,
            CompilationObservations compilationObservations) {
        // Select the instructions and groups belonging to this module.
        String moduleName = module.module().moduleName();
        List<VmInstructionFragment> observedInstructionFragments =
                selectModuleInstructionFragments(moduleName, compilationObservations);
        List<Fragment> vmGroupFragments =
                compilationObservations.vmGroupFragmentsByModule().getOrDefault(moduleName, List.of());

        // Index the text spans recorded during rendering for individual VM instructions.
        Map<FragmentId, List<TextRange>> rangesByFragmentId =
                indexVmInstructionTextRanges(observedInstructionFragments);

        // The observer records group membership without text spans. Calculate group ranges from the child ranges.
        calculateVmGroupTextRanges(vmGroupFragments, compilationObservations.relations(), rangesByFragmentId);

        // Combine the fragments and attach their text ranges.
        List<Fragment> fragments = new ArrayList<>(vmGroupFragments);
        observedInstructionFragments.forEach(instruction -> fragments.add(instruction.fragment()));
        List<FragmentTextMapping> mappings = fragments.stream()
                .map(fragment -> new FragmentTextMapping(fragment.id(), rangesByFragmentId.get(fragment.id())))
                .toList();

        // Build the VM representation with its text and original source filename.
        TextContent content = new TextContent(module.text(), mappings, List.of(), Optional.of("vm"));
        return new Representation(
                representationId,
                JackCompilationStages.VM,
                "VM",
                sequenceNumber,
                content,
                fragments,
                List.of(sourceDocument.sourceFileName()));
    }

    /** Selects a module's observed instruction fragments so their text ranges stay within that module. */
    private List<VmInstructionFragment> selectModuleInstructionFragments(
            String moduleName, CompilationObservations compilationObservations) {
        return compilationObservations.vmInstructions().stream()
                .filter(instruction -> instruction.moduleName().equals(moduleName))
                .toList();
    }

    /** Converts recorded instruction spans to text ranges and indexes them by instruction fragment ID. */
    private Map<FragmentId, List<TextRange>> indexVmInstructionTextRanges(
            List<VmInstructionFragment> observedInstructionFragments) {
        Map<FragmentId, List<TextRange>> rangesByFragmentId = new HashMap<>();
        for (VmInstructionFragment instruction : observedInstructionFragments) {
            TextRange instructionRange = new TextRange(
                    instruction.textSpan().startOffset(), instruction.textSpan().endOffset());
            rangesByFragmentId.put(instruction.fragment().id(), List.of(instructionRange));
        }
        return rangesByFragmentId;
    }

    /**
     * Calculates each VM group's text ranges from its children and adds them to rangesByFragmentId.
     * Observation records group membership. Rendering supplies text ranges only for individual instructions.
     * Each group reads its children's ranges from the index. Instruction ranges must therefore already be indexed.
     * Child groups must precede their parents because their ranges are added only when the loop processes them.
     * AstToVmTranslator reports completion after recursively translating a node's children.
     * CompilationTraceObserver appends each completed node's group to the list, preserving this order.
     */
    private void calculateVmGroupTextRanges(
            List<Fragment> vmGroupFragments,
            List<Relation> relations,
            Map<FragmentId, List<TextRange>> rangesByFragmentId) {
        // Map each VM group ID to the child fragment IDs named by its CONTAINS relations.
        Map<FragmentId, List<FragmentId>> childrenByGroupId = indexVmGroupChildIds(vmGroupFragments, relations);

        // Read the stored text ranges of each group's instructions and child groups.
        // Merge overlapping or adjacent ranges and store the result under the group ID.
        for (Fragment vmGroupFragment : vmGroupFragments) {
            List<TextRange> childRanges = childrenByGroupId.get(vmGroupFragment.id()).stream()
                    .flatMap(childFragmentId -> rangesByFragmentId.get(childFragmentId).stream())
                    .toList();
            rangesByFragmentId.put(vmGroupFragment.id(), mergeOverlappingAndAdjacentRanges(childRanges));
        }
    }

    /** Indexes direct child fragment IDs from CONTAINS relations for this module's VM groups. */
    private Map<FragmentId, List<FragmentId>> indexVmGroupChildIds(
            List<Fragment> vmGroupFragments, List<Relation> relations) {
        // Identify the groups whose children belong in this module's index.
        Set<FragmentId> vmGroupIds = vmGroupFragments.stream().map(Fragment::id).collect(Collectors.toSet());
        Map<FragmentId, List<FragmentId>> childrenByGroupId = new HashMap<>();

        for (Relation relation : relations) {
            // Skip transformations because only containment defines group children.
            if (relation.type() != RelationType.CONTAINS) {
                continue;
            }

            // Record children only when their parent is one of this module's groups.
            FragmentId parentGroupId = relation.sources().iterator().next();
            if (vmGroupIds.contains(parentGroupId)) {
                childrenByGroupId
                        .computeIfAbsent(parentGroupId, ignored -> new ArrayList<>())
                        .addAll(relation.targets());
            }
        }
        return childrenByGroupId;
    }

    /** Joins overlapping ranges and adjacent VM lines, keeping instructions outside the group in separate gaps. */
    private List<TextRange> mergeOverlappingAndAdjacentRanges(List<TextRange> childRanges) {
        // Sort ranges by text position so each can be compared with the preceding range.
        List<TextRange> sortedRanges = childRanges.stream()
                .sorted(Comparator.comparingInt(TextRange::startOffset))
                .toList();
        List<TextRange> mergedRanges = new ArrayList<>();

        for (TextRange childRange : sortedRanges) {
            // Start a separate range when there is no preceding range or other code lies between them.
            // Inclusive ranges on adjacent VM lines are separated by one LF character.
            if (mergedRanges.isEmpty()
                    || childRange.startOffset() > mergedRanges.getLast().endOffset() + 2) {
                mergedRanges.add(childRange);
                continue;
            }

            // Extend the preceding range across overlapping or adjacent VM lines.
            TextRange precedingRange = mergedRanges.removeLast();
            mergedRanges.add(new TextRange(
                    precedingRange.startOffset(), Math.max(precedingRange.endOffset(), childRange.endOffset())));
        }
        return List.copyOf(mergedRanges);
    }
}
