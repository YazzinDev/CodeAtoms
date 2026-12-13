package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.BinaryFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.HackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.*;
import dev.yazzin.backend.shared.domain.model.trace.relation.*;
import dev.yazzin.backend.shared.domain.model.trace.representation.*;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.*;
import dev.yazzin.backend.support.compiler.ConcurrentCompilations;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.*;
import java.util.EnumSet;
import java.util.stream.Collectors;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Complete binary provenance and run isolation")
class BinaryTraceProjectionTest {
    private final CompilationService service = TraceProjectionTestFactory.service();

    @Test
    @DisplayName("Each A or C instruction maps to one binary word and labels occupy no words")
    void mapsEveryMachineWord() {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.loadProgramSources(
                "trace-projection/binary-call", "BinaryCallEntry.jack", "Values.jack");

        // Act
        CompilationTrace trace = compile(sources);

        // Assert
        Representation hack = representation(trace, "Hack");
        Representation binary = representation(trace, "Binary");
        TextContent text = (TextContent) binary.content();
        List<Fragment> machineSources = hack.fragments().stream()
                .filter(fragment -> fragment.type() == HackFragmentType.A_INSTRUCTION
                        || fragment.type() == HackFragmentType.C_INSTRUCTION)
                .toList();

        assertThat(binary.sources()).contains("BinaryCallEntry.jack");
        List<Fragment> words = binary.fragments().stream()
                .filter(fragment -> fragment.type() == BinaryFragmentType.BINARY_INSTRUCTION)
                .toList();
        assertThat(words).hasSameSizeAs(machineSources);
        assertThat(text.text().lines()).allMatch(line -> line.matches("[01]{16}"));
        assertThat(text.text()).startsWith("0000000100000000\n").doesNotEndWith("\n");
        assertThat(text.lineNumberMappings()).hasSameSizeAs(words);
        List<FragmentId> lineAddressIds = binary.fragments().stream()
                .filter(fragment -> fragment.type() == BinaryFragmentType.BINARY_LINE_ADDRESS)
                .map(Fragment::id)
                .toList();
        assertThat(text.lineNumberMappings())
                .extracting(FragmentLineNumberMapping::fragmentId)
                .containsExactlyElementsOf(lineAddressIds);
        Set<FragmentId> lineAddressIdSet = Set.copyOf(lineAddressIds);
        assertThat(text.fragmentTextMappings()).noneMatch(mapping -> lineAddressIdSet.contains(mapping.fragmentId()));
        for (int index = 0; index < text.lineNumberMappings().size(); index++) {
            FragmentLineNumberMapping lineMapping = text.lineNumberMappings().get(index);
            assertThat(lineMapping.lineNumber()).isEqualTo(index + 1);
        }
        Set<FragmentId> wordIds = words.stream().map(Fragment::id).collect(Collectors.toSet());
        List<Relation> mappings = trace.relations().stream()
                .filter(relation -> relation.targets().stream().anyMatch(wordIds::contains))
                .toList();
        assertThat(mappings).hasSameSizeAs(machineSources);
        assertThat(mappings).allSatisfy(relation -> {
            assertThat(relation.type()).isEqualTo(RelationType.MAPS_TO);
            assertThat(relation.sources()).hasSize(1);
            assertThat(relation.targets()).hasSize(1);
        });
        Map<FragmentId, FragmentId> targetBySource = mappings.stream()
                .collect(Collectors.toMap(
                        relation -> relation.sources().iterator().next(),
                        relation -> relation.targets().iterator().next()));
        Map<FragmentId, FragmentTextMapping> textMappings = text.fragmentTextMappings().stream()
                .collect(Collectors.toMap(FragmentTextMapping::fragmentId, mapping -> mapping));
        for (int index = 0; index < machineSources.size(); index++) {
            FragmentId wordId = words.get(index).id();
            assertThat(targetBySource.get(machineSources.get(index).id())).isEqualTo(wordId);
            FragmentTextMapping range = textMappings.get(wordId);
            assertThat(range.fragmentId()).isEqualTo(wordId);
            assertThat(range.ranges()).containsExactly(new TextRange(index * 17, index * 17 + 15));
        }
        Set<FragmentId> labels = hack.fragments().stream()
                .filter(fragment -> fragment.type() == HackFragmentType.LABEL)
                .map(Fragment::id)
                .collect(Collectors.toSet());
        assertThat(targetBySource.keySet()).doesNotContainAnyElementsOf(labels);
    }

    @Test
    @DisplayName("Hack fields map to their corresponding binary bit fields")
    void mapsInstructionFields() {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.loadProgramSources(
                "trace-projection/binary-call", "BinaryCallEntry.jack", "Values.jack");

        // Act
        CompilationTrace trace = compile(sources);

        // Assert
        Representation hack = representation(trace, "Hack");
        Representation binary = representation(trace, "Binary");
        Map<FragmentId, Fragment> fragments = new HashMap<>();
        hack.fragments().forEach(fragment -> fragments.put(fragment.id(), fragment));
        binary.fragments().forEach(fragment -> fragments.put(fragment.id(), fragment));
        Map<FragmentId, String> textByFragment = new HashMap<>();
        for (Representation representation : List.of(hack, binary)) {
            TextContent content = (TextContent) representation.content();
            for (FragmentTextMapping mapping : content.fragmentTextMappings()) {
                TextRange range = mapping.ranges().getFirst();
                textByFragment.put(
                        mapping.fragmentId(), content.text().substring(range.startOffset(), range.endOffset() + 1));
            }
        }
        Map<HackFragmentType, BinaryFragmentType> expected = Map.of(
                HackFragmentType.HACK_ADDRESS_VALUE, BinaryFragmentType.BINARY_ADDRESS_VALUE,
                HackFragmentType.HACK_COMP, BinaryFragmentType.BINARY_COMP,
                HackFragmentType.HACK_DEST, BinaryFragmentType.BINARY_DEST,
                HackFragmentType.HACK_JUMP, BinaryFragmentType.BINARY_JUMP);
        Map<FragmentId, List<Relation>> mappingsBySource = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.MAPS_TO)
                .collect(Collectors.groupingBy(
                        relation -> relation.sources().iterator().next()));
        for (Fragment field : hack.fragments()) {
            if (!(field.type() instanceof HackFragmentType type) || !expected.containsKey(type)) {
                continue;
            }
            List<Relation> mappings = mappingsBySource.getOrDefault(field.id(), List.of());
            assertThat(mappings).hasSize(1);
            FragmentId target = mappings.getFirst().targets().iterator().next();
            assertThat(fragments.get(target).type()).isEqualTo(expected.get(type));
            int width = type == HackFragmentType.HACK_ADDRESS_VALUE ? 15 : type == HackFragmentType.HACK_COMP ? 7 : 3;
            assertThat(textByFragment.get(target)).matches("[01]{" + width + "}");
        }
        assertThat(hack.fragments()).extracting(Fragment::type).containsAll(expected.keySet());
        assertThat(binary.fragments()).extracting(Fragment::type).contains(BinaryFragmentType.BINARY_OPCODE);
    }

    @Test
    @DisplayName("Hack labels map to line addresses of the binary instructions at their ROM addresses")
    void mapsLabelTargets() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("labels", "Labels.jack");

        // Act
        CompilationTrace trace = ((CompilationOutcome.Success) service.compile(
                        List.of(source),
                        EnumSet.noneOf(OptimizationRule.class),
                        new ClasspathVmHackMappingSource().loadMappings()))
                .trace();

        // Assert
        Representation hack = representation(trace, "Hack");
        Representation binary = representation(trace, "Binary");
        TextContent hackText = (TextContent) hack.content();
        Map<FragmentId, FragmentTextMapping> hackMappings = hackText.fragmentTextMappings().stream()
                .collect(Collectors.toMap(FragmentTextMapping::fragmentId, mapping -> mapping));
        List<Fragment> binaryLineAddresses = binary.fragments().stream()
                .filter(fragment -> fragment.type() == BinaryFragmentType.BINARY_LINE_ADDRESS)
                .toList();
        Set<FragmentId> lineAddressIds =
                binaryLineAddresses.stream().map(Fragment::id).collect(Collectors.toSet());
        assertThat(trace.relations().stream().filter(relation -> relation.type() == RelationType.CONTAINS))
                .noneMatch(relation -> relation.sources().stream().anyMatch(lineAddressIds::contains)
                        || relation.targets().stream().anyMatch(lineAddressIds::contains));
        TextContent binaryText = (TextContent) binary.content();
        Map<FragmentId, FragmentLineNumberMapping> binaryMappings = binaryText.lineNumberMappings().stream()
                .collect(Collectors.toMap(FragmentLineNumberMapping::fragmentId, mapping -> mapping));
        List<Fragment> labels = hack.fragments().stream()
                .filter(fragment -> fragment.type() == HackFragmentType.LABEL)
                .toList();
        assertThat(labels).isNotEmpty();
        for (Fragment label : labels) {
            int labelOffset = hackMappings.get(label.id()).ranges().getFirst().startOffset();
            long precedingWords = hackText.text()
                    .substring(0, labelOffset)
                    .lines()
                    .filter(line -> !line.startsWith("("))
                    .count();
            List<Relation> labelRelations = trace.relations().stream()
                    .filter(relation -> relation.type() == RelationType.MAPS_TO
                            && relation.sources().contains(label.id()))
                    .toList();
            assertThat(labelRelations).hasSize(1);
            FragmentId lineAddressId =
                    binaryLineAddresses.get((int) precedingWords).id();
            assertThat(labelRelations.getFirst().targets()).containsExactly(lineAddressId);
            assertThat(binaryMappings.get(lineAddressId).lineNumber()).isEqualTo((int) precedingWords + 1);
        }
    }

    @Test
    @DisplayName("Both source files reach distinct binary words through their own VM instructions")
    void retainsFileOwnershipThroughBinary() {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.loadProgramSources(
                "trace-projection/binary-call", "BinaryCallEntry.jack", "Values.jack");

        // Act
        CompilationTrace trace = compile(sources);

        // Assert
        Representation binary = representation(trace, "Binary");
        Set<FragmentId> words = binary.fragments().stream().map(Fragment::id).collect(Collectors.toSet());
        Map<FragmentId, Set<FragmentId>> outgoing = new HashMap<>();
        for (Relation relation : trace.relations()) {
            for (FragmentId source : relation.sources()) {
                outgoing.computeIfAbsent(source, ignored -> new HashSet<>()).addAll(relation.targets());
            }
        }
        Set<FragmentId> mainWords = reachableWords(trace.representations().get(0), outgoing, words);
        Set<FragmentId> helperWords = reachableWords(trace.representations().get(5), outgoing, words);
        assertThat(mainWords).isNotEmpty().doesNotContainAnyElementsOf(helperWords);
        assertThat(helperWords).isNotEmpty();
        Set<FragmentId> projectWords = new HashSet<>(mainWords);
        projectWords.addAll(helperWords);
        assertThat(projectWords.size()).isLessThan(words.size());
    }

    @Test
    @DisplayName("Concurrent complete compilations preserve word addresses, IDs and relations")
    void isolatesCompleteRuns() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.loadProgramSources(
                "trace-projection/binary-call", "BinaryCallEntry.jack", "Values.jack");
        CompilationTrace expected = compile(sources);

        // Act
        List<CompilationTrace> traces = ConcurrentCompilations.repeat(3, () -> compile(sources));

        // Assert
        assertThat(traces)
                .allSatisfy(trace -> assertThat(trace).isEqualTo(expected).isNotSameAs(expected));
    }

    /** Returns the validated trace from the same compilation service used by the HTTP endpoint. */
    private CompilationTrace compile(List<SourceDocument> sources) {
        return ((CompilationOutcome.Success) service.compile(
                        sources,
                        EnumSet.allOf(OptimizationRule.class),
                        new ClasspathVmHackMappingSource().loadMappings()))
                .trace();
    }

    /** Finds the requested representation by name because the number of OS representations can vary. */
    private Representation representation(CompilationTrace trace, String displayName) {
        return trace.representations().stream()
                .filter(rep -> displayName.equals(rep.displayName()))
                .findFirst()
                .orElseThrow();
    }

    /** Finds related fragments through trace relations. A call does not contain the called function's body. */
    private Set<FragmentId> reachableWords(
            Representation source, Map<FragmentId, Set<FragmentId>> outgoing, Set<FragmentId> words) {
        Set<FragmentId> visited = new HashSet<>();
        Deque<FragmentId> pending = new ArrayDeque<>();
        source.fragments().forEach(fragment -> pending.add(fragment.id()));
        while (!pending.isEmpty()) {
            FragmentId current = pending.removeFirst();
            if (!visited.add(current)) {
                continue;
            }
            pending.addAll(outgoing.getOrDefault(current, Set.of()));
        }
        visited.retainAll(words);
        return visited;
    }
}
