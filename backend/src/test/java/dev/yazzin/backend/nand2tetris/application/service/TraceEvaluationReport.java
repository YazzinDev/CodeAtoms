package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.RESOURCE_PATH;
import static java.util.stream.Collectors.counting;
import static java.util.stream.Collectors.groupingBy;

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
import java.util.Arrays;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

/** Records each evaluation case without keeping the compiled graphs in memory. */
final class TraceEvaluationReport {
    static final int CASES = 41;
    private final Map<String, Case> cases = new LinkedHashMap<>();

    private record Case(
            String scenario,
            List<String> files,
            String optimizations,
            String mapping,
            String expectedStage,
            String expectedWarning,
            String result,
            Measurements measurements) {}

    private record Measurements(
            String stage,
            int representations,
            int fragments,
            long multiRange,
            Map<RelationType, Long> relations,
            int steps) {}

    /** A failed or skipped test still has an entry even if it produces no trace. */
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
        if (cases.containsKey(id)) {
            throw new IllegalArgumentException("Duplicate evaluation case " + id);
        }

        // Distinguish entry files without changing the names submitted to the compiler.
        List<String> inputs = Arrays.stream(files)
                .map(file -> file.equals("Main.jack") ? folder + "/" + file : file)
                .toList();
        cases.put(
                id,
                new Case(
                        scenario,
                        inputs,
                        rules,
                        mapping,
                        expectedStage,
                        expectedWarning,
                        available ? "Failed" : "Skipped",
                        null));
    }

    /** Counts fragments and relations only after all checks for this case pass. */
    void passed(String id, CompilationTrace trace) {
        List<Representation> views = trace.representations();
        int count = views.stream().mapToInt(view -> view.fragments().size()).sum();
        long multiRange = views.stream()
                .map(Representation::content)
                .filter(TextContent.class::isInstance)
                .map(TextContent.class::cast)
                .flatMap(text -> text.fragmentTextMappings().stream())
                .filter(mapping -> mapping.ranges().size() > 1)
                .count();
        Map<RelationType, Long> types = trace.relations().stream().collect(groupingBy(Relation::type, counting()));

        // Keep the expected stage and warning alongside the observed result.
        Measurements measurements = new Measurements(
                views.getLast().displayName(),
                views.size(),
                count,
                multiRange,
                types,
                trace.optimizationSteps().size());
        Case input = cases.get(id);
        cases.put(
                id,
                new Case(
                        input.scenario(),
                        input.files(),
                        input.optimizations(),
                        input.mapping(),
                        input.expectedStage(),
                        input.expectedWarning(),
                        "Passed",
                        measurements));
    }

    int caseCount() {
        return cases.size();
    }

    /** Writes the case data and mapping fingerprint for the report generator. */
    void write() throws IOException, NoSuchAlgorithmException {
        Path path = Path.of(System.getProperty("trace.report", "build/reports/traces.json"));
        Files.createDirectories(path.getParent());
        new JsonMapper()
                .writerWithDefaultPrettyPrinter()
                .writeValue(
                        path.toFile(),
                        Map.of(
                                "cases",
                                cases,
                                "expected",
                                CASES,
                                "java",
                                System.getProperty("java.version"),
                                "mappingSha256",
                                mappingHash()));
    }

    private String mappingHash() throws IOException, NoSuchAlgorithmException {
        try (InputStream input = getClass().getResourceAsStream(RESOURCE_PATH)) {
            if (input == null) {
                return "missing";
            }
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(input.readAllBytes()));
        }
    }
}
