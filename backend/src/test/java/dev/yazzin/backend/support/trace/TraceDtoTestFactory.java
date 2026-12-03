package dev.yazzin.backend.support.trace;

import static dev.yazzin.backend.support.trace.TraceContractSamples.*;

import dev.yazzin.backend.shared.presentation.dto.trace.CompilationTraceDto;
import dev.yazzin.backend.shared.presentation.dto.trace.fragment.FragmentDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.RepresentationDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.FragmentTextMappingDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TextContentDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TextRangeDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TreeContentDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TreeNodeDto;
import java.util.List;

/** Invalid DTO graphs for checking recursive Jakarta Validation at the transport boundary. */
public final class TraceDtoTestFactory {
    private static final int INITIAL_SEQUENCE = 0;
    private static final int NEGATIVE_OFFSET = -1;
    private static final int FIRST_CHARACTER_OFFSET = 0;
    private static final String ROOT_LABEL = "Contract root";
    private static final String LEAF_LABEL = "Contract leaf";

    private TraceDtoTestFactory() {}

    /** Supplies source names for DTO validation tests. */
    public static RepresentationDto representationWithSources(List<String> sources) {
        TreeNodeDto root = new TreeNodeDto("AST_CLASS", ROOT_LABEL, List.of());
        TreeContentDto content = new TreeContentDto(root);
        return new RepresentationDto(
                "AST_MAIN", "AST", content, List.of(new FragmentDto(root.fragmentId(), "CLASS_NODE")), sources);
    }

    /** Places a negative text offset in a nested mapping to check recursive validation. */
    public static CompilationTraceDto invalidTextRange() {
        TextContentDto invalidContent = new TextContentDto(
                TARGET_TEXT,
                List.of(new FragmentTextMappingDto(
                        JACK_TARGET.value(), List.of(new TextRangeDto(NEGATIVE_OFFSET, FIRST_CHARACTER_OFFSET)))),
                List.of(),
                null);
        return new CompilationTraceDto(
                List.of(new RepresentationDto("JACK", "Jack", invalidContent, List.of(), List.of())),
                List.of(),
                List.of());
    }

    /** Puts the missing ID in a child so the test checks validation beyond the root node. */
    public static TreeContentDto treeWithMissingLeafIdentifier() {
        TreeNodeDto invalidLeaf = new TreeNodeDto(null, LEAF_LABEL, List.of());
        return new TreeContentDto(new TreeNodeDto("AST", ROOT_LABEL, List.of(invalidLeaf)));
    }
}
