package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.RESOURCE_PATH;
import static java.util.stream.Collectors.counting;
import static java.util.stream.Collectors.groupingBy;
import static java.util.stream.Collectors.joining;

import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Collects Markdown rows and totals without keeping the compiled graphs in memory. */
final class TraceEvaluationReport {
    static final int CASES = 41;
    private final List<String> expectations = new ArrayList<>();
    private final Map<String, String> measurements = new LinkedHashMap<>();
    private final List<String> stages = new ArrayList<>();
    private final Map<RelationType, Long> relationTotals = new EnumMap<>(RelationType.class);
    private long fragments;
    private int skipped;

    /** A failed or skipped test still has a row even if it produces no trace. */
    void start(
            String id,
            String scenario,
            String folder,
            String[] files,
            String rules,
            String mapping,
            String expectedStage,
            String expectedWarning,
            boolean available) {
        if (measurements.containsKey(id)) {
            throw new IllegalArgumentException("Duplicate evaluation case " + id);
        }

        // Distinguish entry files without changing the names submitted to the compiler.
        String inputs = Arrays.stream(files)
                .map(file -> file.equals("Main.jack") ? folder + "/" + file : file)
                .collect(joining(", "));
        expectations.add("| %s | %s | %s | %s | %s | %s | %s |"
                .formatted(
                        id,
                        scenario,
                        expectedStage,
                        expectedWarning == null ? "None" : expectedWarning,
                        rules,
                        mapping,
                        inputs));
        if (!available) {
            skipped++;
        }
        measurements.put(
                id, "| " + id + (available ? " | Failed" : " | Skipped") + " | - | - | - | - | - | - | - | - |");
    }

    void passed(String id, CompilationTrace trace) {
        List<Representation> views = trace.representations();
        String stage = views.getLast().displayName();
        int count = views.stream().mapToInt(view -> view.fragments().size()).sum();
        long multiRange = views.stream()
                .map(Representation::content)
                .filter(TextContent.class::isInstance)
                .map(TextContent.class::cast)
                .flatMap(text -> text.fragmentTextMappings().stream())
                .filter(mapping -> mapping.ranges().size() > 1)
                .count();
        Map<RelationType, Long> types = trace.relations().stream().collect(groupingBy(Relation::type, counting()));

        measurements.put(
                id,
                String.format(
                        Locale.US,
                        "| %s | Passed | %s | %,d | %,d | %,d | %,d | %,d | %,d | %,d |",
                        id,
                        stage,
                        views.size(),
                        count,
                        multiRange,
                        types.getOrDefault(RelationType.CONTAINS, 0L),
                        types.getOrDefault(RelationType.MAPS_TO, 0L),
                        types.getOrDefault(RelationType.OPTIMIZED_TO, 0L),
                        trace.optimizationSteps().size()));
        stages.add(stage);
        fragments += count;
        types.forEach((type, amount) -> relationTotals.merge(type, amount, Long::sum));
    }

    int caseCount() {
        return measurements.size();
    }

    void write() throws IOException, NoSuchAlgorithmException {
        Path path = Path.of(System.getProperty("trace.report", "build/reports/trace-evaluation.md"));
        int executed = expectations.size() - skipped;
        Map<String, Long> totals = stages.stream().collect(groupingBy(stage -> stage, counting()));
        String status = stages.size() == CASES && caseCount() == CASES ? "Complete run." : "Incomplete run.";
        System.out.printf(
                "%s %d passed, %d failed, %d skipped.%n", status, stages.size(), executed - stages.size(), skipped);
        String markdown = String.format(
                Locale.US,
                TEMPLATE,
                status,
                CASES,
                executed,
                stages.size(),
                executed - stages.size(),
                skipped,
                totals.getOrDefault("VM", 0L),
                totals.getOrDefault("Hack", 0L),
                totals.getOrDefault("Binary", 0L),
                fragments,
                relationTotals.getOrDefault(RelationType.CONTAINS, 0L),
                relationTotals.getOrDefault(RelationType.MAPS_TO, 0L),
                relationTotals.getOrDefault(RelationType.OPTIMIZED_TO, 0L),
                relationTotals.values().stream().mapToLong(Long::longValue).sum(),
                String.join("\n", expectations),
                String.join("\n", measurements.values()),
                System.getProperty("trace.revision", "unavailable"),
                System.getProperty("java.version"),
                mappingHash());
        Files.createDirectories(path.getParent());
        Files.writeString(path, markdown);
    }

    private String mappingHash() throws IOException, NoSuchAlgorithmException {
        try (InputStream input = getClass().getResourceAsStream(RESOURCE_PATH)) {
            if (input == null) {
                return "missing";
            }
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(input.readAllBytes()));
        }
    }

    private static final String TEMPLATE = """
                # Jack compilation trace evaluation

                **%s** All %d configurations use the same structural checks.
                Each Project 11 program runs twice, once with all Jack optimizations enabled (all) and once with none (off).
                Both runs use the same source files and local VM-to-Hack rules.

                | Executed | Passed | Failed | Skipped | Ended at VM | Ended at Hack | Ended at Binary |
                | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
                | %d | %d | %d | %d | %d | %d | %d |

                Totals include startup and library code in each passing trace.

                | Fragments | CONTAINS | MAPS_TO | OPTIMIZED_TO | Total relations |
                | ---: | ---: | ---: | ---: | ---: |
                | %,d | %,d | %,d | %,d | %,d |

                ## What each case checks

                **Model invariants.** `CompilationTraceValidationService` checks unique IDs, valid relation endpoints,
                acyclic containment with at most one parent per fragment, consistent text ranges and trees,
                and consecutive optimization states per file.

                **Compilation checks.** `JackTraceEvaluationTest` requires successful compilation, at least one relation
                and Jack, AST and VM representations in order for each file. The final stage and warning codes must match
                the table. With optimizations off, the trace must contain no optimization steps.

                **Scope.** This evaluation does not check whether each relation links the intended fragments.
                In case W, the two operands of `7 + 7` could map to the wrong `push constant 7` instructions and still pass.
                The separate test `CompilationTraceProjectionTest.distinguishesOperandOccurrences()` checks those mappings.

                ## Input configurations and expected outcomes

                | Case | Input scenario | Expected stage | Expected warning | Optimizations | VM-to-Hack rules | Files in order |
                | --- | --- | --- | --- | --- | --- | --- |
                %s

                ## Measurements

                Each relation counts once. Multi-range fragments span separate text intervals.

                | Case | Result | Final stage | Representations | Fragments | Multi-range | CONTAINS | MAPS_TO | OPTIMIZED_TO | Steps |
                | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
                %s

                ## Reproducing the run

                Run `make backend-trace-evaluation` from the repository root.
                Without `local-mappings/vm-hack-mappings.json`, the suite skips cases that require Hack or Binary.

                - Cases: `backend/src/test/resources/trace-evaluation.csv`
                - Git revision: `%s`
                - Java version: `%s`
                - Local VM-to-Hack mappings (SHA-256): `%s`
                """;
}
