package dev.yazzin.backend.assertions;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.groups.Tuple.tuple;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.BinaryFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.HackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.BinaryInstructionFragment;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.CompilationObservations;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.HackInstructionFragment;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.JackSourceFragment;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.VmInstructionFragment;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.assertj.core.api.AbstractAssert;

/** Checks observed provenance against original texts and independently addressable occurrences. */
public final class CompilationObservationsAssert
        extends AbstractAssert<CompilationObservationsAssert, CompilationObservations> {
    private CompilationObservationsAssert(CompilationObservations actual) {
        super(actual, CompilationObservationsAssert.class);
    }

    /** Starts assertions for the compiler's successfully collected observation result. */
    public static CompilationObservationsAssert assertThatObservations(CompilationObservations actual) {
        return new CompilationObservationsAssert(actual);
    }

    /** Requires an exact direct relation rather than a transitive or context-based match. */
    public CompilationObservationsAssert hasRelation(RelationType type, FragmentId source, FragmentId target) {
        assertThat(actual.relations()).anySatisfy(relation -> {
            assertThat(relation.type()).isEqualTo(type);
            assertThat(relation.sources()).containsExactly(source);
            assertThat(relation.targets()).containsExactly(target);
        });
        return this;
    }

    /**
     * Requires exactly one direct mapping from the specified Hack field to the binary field.
     * Instruction objects are matched by identity and their field IDs must be unique.
     *
     * @param hackInstruction exact Hack instruction object containing the source field
     * @param hackFieldType source field type
     * @param binaryInstruction exact binary instruction object containing the target field
     * @param binaryFieldType target field type
     */
    public CompilationObservationsAssert hasOnlyFieldMapping(
            HackInstruction hackInstruction,
            HackFragmentType hackFieldType,
            BinaryInstruction binaryInstruction,
            BinaryFragmentType binaryFieldType) {
        FragmentId hackFieldId = hackFieldId(hackInstruction, hackFieldType);
        FragmentId binaryFieldId = binaryFieldId(binaryInstruction, binaryFieldType);
        assertThat(actual.relations())
                .as("%s fragment %s maps only to binary fragment %s", hackFieldType, hackFieldId, binaryFieldId)
                .filteredOn(relation -> relation.type() == RelationType.MAPS_TO
                        && relation.sources().contains(hackFieldId))
                .extracting(Relation::sources, Relation::targets)
                .containsExactly(tuple(Set.of(hackFieldId), Set.of(binaryFieldId)));
        return this;
    }

    /**
     * Requires the specified binary field to have no direct incoming mapping.
     *
     * @param binaryInstruction exact binary instruction object containing the field
     * @param binaryFieldType field type that must have no incoming mapping
     */
    public CompilationObservationsAssert hasNoFieldMappingTo(
            BinaryInstruction binaryInstruction, BinaryFragmentType binaryFieldType) {
        FragmentId binaryFieldId = binaryFieldId(binaryInstruction, binaryFieldType);
        assertThat(actual.relations())
                .as("no fragment maps to binary field %s", binaryFieldType)
                .filteredOn(relation -> relation.type() == RelationType.MAPS_TO
                        && relation.targets().contains(binaryFieldId))
                .isEmpty();
        return this;
    }

    /** Finds the unique field ID belonging to the exact Hack instruction object. */
    private FragmentId hackFieldId(HackInstruction hackInstruction, HackFragmentType hackFieldType) {
        List<HackInstructionFragment> matchingFields = actual.hackInstructions().stream()
                .filter(observation -> observation.instruction() == hackInstruction
                        && observation.fragment().type() == hackFieldType)
                .toList();
        assertThat(matchingFields)
                .as("one %s fragment belongs to Hack instruction %s", hackFieldType, hackInstruction)
                .hasSize(1);
        FragmentId fieldId = matchingFields.getFirst().fragment().id();
        assertThat(actual.hackInstructions())
                .as("Hack field %s has a unique fragment ID", hackFieldType)
                .filteredOn(observation -> observation.fragment().id().equals(fieldId))
                .hasSize(1);
        return fieldId;
    }

    /** Finds the unique field ID belonging to the exact binary instruction object. */
    private FragmentId binaryFieldId(BinaryInstruction binaryInstruction, BinaryFragmentType binaryFieldType) {
        List<BinaryInstructionFragment> matchingFields = actual.binaryInstructions().stream()
                .filter(observation -> observation.instruction() == binaryInstruction
                        && observation.fragment().type() == binaryFieldType)
                .toList();
        assertThat(matchingFields)
                .as("one %s fragment belongs to binary instruction %s", binaryFieldType, binaryInstruction)
                .hasSize(1);
        FragmentId fieldId = matchingFields.getFirst().fragment().id();
        assertThat(actual.binaryInstructions())
                .as("binary field %s has a unique fragment ID", binaryFieldType)
                .filteredOn(observation -> observation.fragment().id().equals(fieldId))
                .hasSize(1);
        return fieldId;
    }

    /**
     * Checks unique source occurrences, fragment IDs, relation IDs and AST objects.
     * Requires valid relation endpoints and JACK text ranges that respect document bounds and containment.
     */
    public CompilationObservationsAssert hasConsistentOccurrences() {
        // Check that each source occurrence is recorded once.
        assertThat(actual.jackSourceFragments())
                .extracting(JackSourceFragment::occurrence)
                .as("document, syntax category and range distinguish source occurrences")
                .doesNotHaveDuplicates();

        // Collect the JACK, AST and VM fragment IDs and check their uniqueness.
        List<FragmentId> fragmentIds = new ArrayList<>();
        actual.jackSourceFragments()
                .forEach(source -> fragmentIds.add(source.fragment().id()));
        actual.astFragments().forEach(ast -> fragmentIds.add(ast.fragment().id()));
        actual.vmInstructions()
                .forEach(instruction -> fragmentIds.add(instruction.fragment().id()));
        actual.vmGroupFragmentsByModule()
                .values()
                .forEach(groups -> groups.forEach(group -> fragmentIds.add(group.id())));
        actual.vmBootstrapRootFragment().ifPresent(fragment -> fragmentIds.add(fragment.id()));
        assertThat(fragmentIds).doesNotHaveDuplicates();

        // Check relation IDs and verify that every endpoint refers to a collected fragment.
        assertThat(actual.relations()).extracting(relation -> relation.id()).doesNotHaveDuplicates();
        actual.relations().forEach(relation -> {
            assertThat(relation.sources()).isNotEmpty().isSubsetOf(fragmentIds);
            assertThat(relation.targets()).isNotEmpty().isSubsetOf(fragmentIds);
        });

        // Check AST object identity so equal nodes can still have distinct occurrences.
        Map<AstNode, Boolean> seenNodes = new IdentityHashMap<>();
        actual.astFragments()
                .forEach(ast -> assertThat(seenNodes.put(ast.node(), true))
                        .as("each AST object is reported once")
                        .isNull());

        // Check source bounds and nesting against the original documents.
        Map<FragmentId, JackSourceFragment> sources = actual.jackSourceFragments().stream()
                .collect(Collectors.toMap(source -> source.fragment().id(), source -> source));
        actual.jackSourceFragments()
                .forEach(source -> assertThat(source.occurrence().span().endOffset())
                        .isLessThan(source.occurrence().document().sourceCode().length()));
        actual.relations().stream()
                .filter(relation -> relation.type() == RelationType.CONTAINS)
                .filter(relation ->
                        sources.containsKey(relation.sources().iterator().next()))
                .forEach(relation -> checkSourceContainment(
                        sources.get(relation.sources().iterator().next()),
                        sources.get(relation.targets().iterator().next())));
        return this;
    }

    /** Compares every observed instruction with its module's ordered instructions and text lines. */
    public CompilationObservationsAssert hasCompleteRenderedInstructions() {
        // Compare the observed instruction count with the rendered modules.
        Map<String, RenderedVmModule> modules = actual.renderedModules().stream()
                .collect(Collectors.toMap(module -> module.module().moduleName(), module -> module));
        int instructionCount = modules.values().stream()
                .mapToInt(module -> module.module().instructions().size())
                .sum();
        assertThat(actual.vmInstructions()).hasSize(instructionCount);

        // Index fragments by instruction identity and reject duplicate observations.
        Map<VmInstruction, VmInstructionFragment> fragmentsByInstruction = new IdentityHashMap<>();
        for (VmInstructionFragment fragment : actual.vmInstructions()) {
            assertThat(fragmentsByInstruction.put(fragment.instruction(), fragment))
                    .as("each generated instruction object belongs to exactly one fragment")
                    .isNull();
        }

        // Check each instruction's module, text range and line boundary in output order.
        for (RenderedVmModule module : actual.renderedModules()) {
            List<VmInstruction> instructions = module.module().instructions();
            String[] expectedLines = module.text().split("\n");
            int expectedStart = 0;
            for (int instructionIndex = 0; instructionIndex < instructions.size(); instructionIndex++) {
                VmInstruction instruction = instructions.get(instructionIndex);
                VmInstructionFragment fragment = fragmentsByInstruction.get(instruction);
                assertThat(fragment).isNotNull();
                assertThat(fragment.moduleName()).isEqualTo(module.module().moduleName());
                assertThat(fragment.instruction()).isSameAs(instruction);
                SourceSpan span = fragment.textSpan();
                String expectedLine = expectedLines[instructionIndex];
                assertThat(span.startOffset()).isEqualTo(expectedStart);
                assertThat(module.text().substring(span.startOffset(), span.endOffset() + 1))
                        .isEqualTo(expectedLine)
                        .doesNotContain("\n", "\r");
                if (instructionIndex < instructions.size() - 1) {
                    assertThat(module.text().charAt(span.endOffset() + 1)).isEqualTo('\n');
                } else {
                    assertThat(span.endOffset()).isEqualTo(module.text().length() - 1);
                }
                expectedStart += expectedLine.length() + 1;
            }
        }
        return this;
    }

    /** Containment must describe actual nesting in one document rather than coincident offsets. */
    private void checkSourceContainment(JackSourceFragment parent, JackSourceFragment child) {
        assertThat(parent).isNotNull();
        assertThat(child).isNotNull();
        assertThat(parent.occurrence().document()).isSameAs(child.occurrence().document());
        assertThat(child.occurrence().span().startOffset())
                .isGreaterThanOrEqualTo(parent.occurrence().span().startOffset());
        assertThat(child.occurrence().span().endOffset())
                .isLessThanOrEqualTo(parent.occurrence().span().endOffset());
    }
}
