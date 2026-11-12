package dev.yazzin.backend.pascal.domain.service.trace;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.pascal.domain.model.fragment.JasminFragmentType;
import dev.yazzin.backend.pascal.domain.model.fragment.PascalFragmentType;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextRange;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeNode;
import java.util.List;
import java.util.stream.Collectors;
import org.assertj.core.api.AbstractAssert;

/** Checks Pascal source occurrences and their paths through the parse tree into Jasmin. */
final class PascalTraceAssert extends AbstractAssert<PascalTraceAssert, CompilationTrace> {
    private static final RepresentationId SOURCE_REPRESENTATION = new RepresentationId("PASCAL_SOURCE");
    private static final RepresentationId TREE_REPRESENTATION = new RepresentationId("PASCAL_TREE");
    private static final RepresentationId JASMIN_REPRESENTATION = new RepresentationId("PASCAL_JASMIN");

    private PascalTraceAssert(CompilationTrace trace) {
        super(trace, PascalTraceAssert.class);
    }

    /** Starts assertions on one assembled Pascal trace. */
    static PascalTraceAssert assertThatPascalTrace(CompilationTrace trace) {
        return new PascalTraceAssert(trace);
    }

    /** Checks a source construct's inclusive UTF-16 range and its matching parse-tree fragment. */
    PascalTraceAssert hasSourceFragmentMappedToTree(PascalFragmentType sourceType, TextRange sourceRange) {
        FragmentId sourceFragmentId = sourceFragmentId(sourceType, sourceRange);
        FragmentId treeFragmentId = singleMappedTarget(sourceFragmentId);
        assertThat(representation(TREE_REPRESENTATION).fragments())
                .as("parse-tree counterpart of %s at %s", sourceType, sourceRange)
                .anySatisfy(fragment -> {
                    assertThat(fragment.id()).isEqualTo(treeFragmentId);
                    assertThat(fragment.type()).isEqualTo(sourceType);
                });
        return this;
    }

    /** Checks direct source containment for constructs with exact inclusive ranges. */
    PascalTraceAssert hasSourceContainment(
            PascalFragmentType parentType, TextRange parentRange, PascalFragmentType childType, TextRange childRange) {
        FragmentId parentId = sourceFragmentId(parentType, parentRange);
        FragmentId childId = sourceFragmentId(childType, childRange);
        assertThat(actual.relations()).anySatisfy(relation -> {
            assertThat(relation.type()).isEqualTo(RelationType.CONTAINS);
            assertThat(relation.sources()).containsExactly(parentId);
            assertThat(relation.targets()).containsExactly(childId);
        });
        return this;
    }

    /** Checks every displayed parser rule and terminal, including punctuation and EOF. */
    PascalTraceAssert hasParseTreeShape(String expectedShape) {
        TreeContent treeContent =
                (TreeContent) representation(TREE_REPRESENTATION).content();
        assertThat(treeContent.roots()).as("one complete Pascal parse tree").hasSize(1);
        assertThat(treeShape(treeContent.roots().getFirst())).isEqualTo(expectedShape);
        return this;
    }

    /** Formats only tree labels and child order so generated IDs do not affect structural expectations. */
    private String treeShape(TreeNode treeNode) {
        if (treeNode.children().isEmpty()) {
            return treeNode.label();
        }
        String children = treeNode.children().stream().map(this::treeShape).collect(Collectors.joining(" "));
        return "(" + treeNode.label() + " " + children + ")";
    }

    /** Checks separate Jasmin ranges for two literal occurrences with the same generated text. */
    PascalTraceAssert hasSeparateLiteralOutput(
            TextRange firstSourceRange, TextRange secondSourceRange, String expectedJasmin) {
        FragmentId firstTemplateId = mappedTemplateId(PascalFragmentType.PASCAL_INTEGER_CONSTANT, firstSourceRange);
        FragmentId secondTemplateId = mappedTemplateId(PascalFragmentType.PASCAL_INTEGER_CONSTANT, secondSourceRange);
        TextRange firstJasminRange = jasminRange(firstTemplateId);
        TextRange secondJasminRange = jasminRange(secondTemplateId);
        assertThat(firstJasminRange)
                .as("distinct output positions for equal source expressions")
                .isNotEqualTo(secondJasminRange);
        assertThat(jasminText(firstJasminRange)).isEqualTo(expectedJasmin);
        assertThat(jasminText(secondJasminRange)).isEqualTo(expectedJasmin);
        return this;
    }

    /** Checks that a structural parentheses node and its semantic expression share one rendered template. */
    PascalTraceAssert hasSharedParenthesizedOutput(TextRange innerRange, String expectedJasmin) {
        FragmentId sourceExpressionId = sourceFragmentId(PascalFragmentType.PASCAL_BINARY_EXPRESSION, innerRange);
        FragmentId treeExpressionId = singleMappedTarget(sourceExpressionId);
        List<FragmentId> treeParentIds = actual.relations().stream()
                .filter(relation -> relation.type() == RelationType.CONTAINS)
                .filter(relation -> relation.targets().contains(treeExpressionId))
                .flatMap(relation -> relation.sources().stream())
                .toList();
        assertThat(treeParentIds).as("parentheses around the tree expression").hasSize(1);
        FragmentId innerTemplateId = singleMappedTarget(treeExpressionId);
        FragmentId enclosingTemplateId = singleMappedTarget(treeParentIds.getFirst());
        assertThat(innerTemplateId)
                .as("template shared by the expression and its structural parent")
                .isEqualTo(enclosingTemplateId);
        assertThat(jasminText(jasminRange(innerTemplateId))).isEqualTo(expectedJasmin);
        return this;
    }

    /** Checks the direct template containment for multiplication inside an additive expression. */
    PascalTraceAssert hasNestedArithmeticTemplates(TextRange enclosingRange, TextRange innerRange) {
        FragmentId enclosingTemplateId = mappedTemplateId(PascalFragmentType.PASCAL_BINARY_EXPRESSION, enclosingRange);
        FragmentId innerTemplateId = mappedTemplateId(PascalFragmentType.PASCAL_BINARY_EXPRESSION, innerRange);
        assertThat(actual.relations())
                .as("template parent of the nested expression")
                .anySatisfy(relation -> {
                    assertThat(relation.type()).isEqualTo(RelationType.CONTAINS);
                    assertThat(relation.sources()).containsExactly(enclosingTemplateId);
                    assertThat(relation.targets()).containsExactly(innerTemplateId);
                });
        return this;
    }

    /** Checks the Jasmin category and text mapped from one source rule's inclusive UTF-16 range. */
    PascalTraceAssert hasMappedJasminText(
            PascalFragmentType sourceType,
            TextRange sourceRange,
            JasminFragmentType expectedJasminType,
            String expectedJasmin) {
        FragmentId sourceId = sourceFragmentId(sourceType, sourceRange);
        FragmentId treeId = singleMappedTarget(sourceId);
        List<FragmentId> targetIds = actual.relations().stream()
                .filter(relation -> relation.type() == RelationType.MAPS_TO)
                .filter(relation -> relation.sources().contains(treeId))
                .flatMap(relation -> relation.targets().stream())
                .toList();
        List<FragmentId> matchingIds = representation(JASMIN_REPRESENTATION).fragments().stream()
                .filter(fragment -> fragment.type() == expectedJasminType)
                .map(Fragment::id)
                .filter(targetIds::contains)
                .filter(id -> jasminText(jasminRange(id)).equals(expectedJasmin))
                .toList();
        assertThat(matchingIds)
                .as("Jasmin for %s at %s", sourceType, sourceRange)
                .hasSize(1);
        FragmentId templateId = matchingIds.getFirst();
        if (expectedJasminType == JasminFragmentType.JASMIN_INSTRUCTION) {
            TextRange range = jasminRange(templateId);
            TextContent content =
                    (TextContent) representation(JASMIN_REPRESENTATION).content();
            assertThat(content.text().substring(range.startOffset(), range.endOffset() + 1))
                    .isEqualTo(expectedJasmin);
        }
        assertThat(representation(JASMIN_REPRESENTATION).fragments())
                .filteredOn(fragment -> fragment.id().equals(templateId))
                .extracting(Fragment::type)
                .as("Jasmin fragment type for %s at %s", sourceType, sourceRange)
                .containsExactly(expectedJasminType);
        assertThat(jasminText(jasminRange(templateId)))
                .as("Jasmin for %s at %s", sourceType, sourceRange)
                .isEqualTo(expectedJasmin);
        return this;
    }

    /** Requires exactly the given Jasmin texts as direct targets of a source construct. */
    PascalTraceAssert hasOnlyMappedJasminTexts(
            PascalFragmentType sourceType, TextRange sourceRange, String... expectedJasmin) {
        FragmentId sourceId = sourceFragmentId(sourceType, sourceRange);
        FragmentId treeId = singleMappedTarget(sourceId);
        List<String> mappedTexts = actual.relations().stream()
                .filter(relation -> relation.type() == RelationType.MAPS_TO)
                .filter(relation -> relation.sources().contains(treeId))
                .flatMap(relation -> relation.targets().stream())
                .map(this::jasminRange)
                .map(this::jasminText)
                .toList();
        assertThat(mappedTexts).containsExactlyInAnyOrder(expectedJasmin);
        return this;
    }

    /** Requires equal operators at different source positions to map to distinct output positions. */
    PascalTraceAssert hasSeparateOperatorOutput(TextRange firstRange, TextRange secondRange, String expectedJasmin) {
        FragmentId firstId = mappedTemplateId(PascalFragmentType.PASCAL_OPERATOR, firstRange);
        FragmentId secondId = mappedTemplateId(PascalFragmentType.PASCAL_OPERATOR, secondRange);
        assertThat(jasminRange(firstId)).isNotEqualTo(jasminRange(secondId));
        assertThat(jasminText(jasminRange(firstId))).isEqualTo(expectedJasmin);
        assertThat(jasminText(jasminRange(secondId))).isEqualTo(expectedJasmin);
        return this;
    }

    /** Checks a parameter's exact position within one rendered Jasmin method signature. */
    PascalTraceAssert hasParameterDescriptorInSignature(
            TextRange sourceRange, String signature, int signatureOffset, int descriptorLength) {
        TextContent content =
                (TextContent) representation(JASMIN_REPRESENTATION).content();
        int signatureStart = content.text().indexOf(signature);
        assertThat(signatureStart).as("method signature %s", signature).isGreaterThanOrEqualTo(0);
        FragmentId descriptorId = mappedTemplateId(PascalFragmentType.PASCAL_PARAMETER, sourceRange);
        int expectedStart = signatureStart + signatureOffset;
        assertThat(jasminRange(descriptorId))
                .isEqualTo(new TextRange(expectedStart, expectedStart + descriptorLength - 1));
        return this;
    }

    /** Distinguishes equal parameter descriptors by their rendered positions. */
    PascalTraceAssert hasSeparateParameterDescriptors(TextRange firstRange, TextRange secondRange) {
        FragmentId firstId = mappedTemplateId(PascalFragmentType.PASCAL_PARAMETER, firstRange);
        FragmentId secondId = mappedTemplateId(PascalFragmentType.PASCAL_PARAMETER, secondRange);
        assertThat(jasminRange(firstId)).isNotEqualTo(jasminRange(secondId));
        return this;
    }

    /** Checks the direct Jasmin containment of two source constructs. */
    PascalTraceAssert hasContainedJasmin(
            PascalFragmentType parentType, TextRange parentRange, PascalFragmentType childType, TextRange childRange) {
        FragmentId parentId = mappedTemplateId(parentType, parentRange);
        FragmentId childId = mappedTemplateId(childType, childRange);
        assertThat(actual.relations()).anySatisfy(relation -> {
            assertThat(relation.type()).isEqualTo(RelationType.CONTAINS);
            assertThat(relation.sources()).containsExactly(parentId);
            assertThat(relation.targets()).containsExactly(childId);
        });
        return this;
    }

    /** Follows source-to-tree and tree-to-Jasmin mappings for one occurrence. */
    private FragmentId mappedTemplateId(PascalFragmentType sourceType, TextRange sourceRange) {
        FragmentId sourceFragmentId = sourceFragmentId(sourceType, sourceRange);
        FragmentId treeFragmentId = singleMappedTarget(sourceFragmentId);
        return singleMappedTarget(treeFragmentId);
    }

    /** Locates a source fragment by its type and exact inclusive range, independently of generated IDs. */
    private FragmentId sourceFragmentId(PascalFragmentType sourceType, TextRange sourceRange) {
        Representation sourceRepresentation = representation(SOURCE_REPRESENTATION);
        TextContent sourceContent = (TextContent) sourceRepresentation.content();
        List<FragmentId> matchingIds = sourceContent.fragmentTextMappings().stream()
                .filter(mapping -> mapping.ranges().contains(sourceRange))
                .map(mapping -> mapping.fragmentId())
                .toList();
        List<Fragment> matchingFragments = sourceRepresentation.fragments().stream()
                .filter(fragment -> fragment.type() == sourceType)
                .filter(fragment -> matchingIds.contains(fragment.id()))
                .toList();
        assertThat(matchingFragments)
                .as("%s fragment at %s", sourceType, sourceRange)
                .hasSize(1);
        return matchingFragments.getFirst().id();
    }

    /** Requires exactly one direct mapping target for the source occurrence under test. */
    private FragmentId singleMappedTarget(FragmentId sourceFragmentId) {
        List<FragmentId> targetIds = actual.relations().stream()
                .filter(relation -> relation.type() == RelationType.MAPS_TO)
                .filter(relation -> relation.sources().contains(sourceFragmentId))
                .flatMap(relation -> relation.targets().stream())
                .toList();
        assertThat(targetIds).as("mapping target of %s", sourceFragmentId).hasSize(1);
        return targetIds.getFirst();
    }

    /** Requires one selectable Jasmin range for the template occurrence under test. */
    private TextRange jasminRange(FragmentId templateFragmentId) {
        TextContent jasminContent =
                (TextContent) representation(JASMIN_REPRESENTATION).content();
        List<TextRange> templateRanges = jasminContent.fragmentTextMappings().stream()
                .filter(mapping -> mapping.fragmentId().equals(templateFragmentId))
                .flatMap(mapping -> mapping.ranges().stream())
                .toList();
        assertThat(templateRanges).as("Jasmin range of %s", templateFragmentId).hasSize(1);
        return templateRanges.getFirst();
    }

    /** Reads instruction text while ignoring platform line endings and outer template indentation. */
    private String jasminText(TextRange jasminRange) {
        String jasminText = ((TextContent) representation(JASMIN_REPRESENTATION).content()).text();
        return jasminText
                .substring(jasminRange.startOffset(), jasminRange.endOffset() + 1)
                .replace("\r\n", "\n")
                .strip();
    }

    /** Locates a representation by its contract ID instead of relying on a list position. */
    private Representation representation(RepresentationId representationId) {
        isNotNull();
        return actual.representations().stream()
                .filter(representation -> representation.id().equals(representationId))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing representation: " + representationId.value()));
    }
}
