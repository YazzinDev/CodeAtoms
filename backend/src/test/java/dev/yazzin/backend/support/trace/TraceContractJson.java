package dev.yazzin.backend.support.trace;

import static dev.yazzin.backend.support.trace.TraceContractSamples.CONTRACT_RESOURCE_DIRECTORY;

import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.pascal.domain.model.fragment.JasminFragmentType;
import dev.yazzin.backend.pascal.domain.model.fragment.PascalFragmentType;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.presentation.mapper.CompilationTraceDtoMapper;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.mapstruct.factory.Mappers;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

/**
 * Generates contract output and reads independent expectations from the same resource directory.
 */
public final class TraceContractJson {
    private static final String ASSIGNMENT_EXPECTED = "assignment.expected.json";
    private static final String OPTIMIZATION_EXPECTED = "optimization.expected.json";
    private static final String CUSTOM_REPRESENTATION_EXPECTED = "custom-representation.expected.json";
    private static final String ENUMS_EXPECTED = "enums.expected.json";

    private TraceContractJson() {}

    /**
     * Maps fresh domain inputs using the supplied production mapper and serializes them to JSON
     * trees. The contract test supplies Spring's mapper and ObjectMapper so application configuration
     * is checked.
     */
    public static Map<String, JsonNode> generatedDocuments(
            ObjectMapper objectMapper, CompilationTraceDtoMapper traceMapper) {
        Map<String, JsonNode> documents = new LinkedHashMap<>();
        documents.put(
                ASSIGNMENT_EXPECTED,
                objectMapper.valueToTree(traceMapper.toApiDto(TraceContractFixtures.assignmentTrace())));
        documents.put(
                OPTIMIZATION_EXPECTED,
                objectMapper.valueToTree(traceMapper.toApiDto(TraceContractFixtures.optimizationTrace())));
        documents.put(
                CUSTOM_REPRESENTATION_EXPECTED,
                objectMapper.valueToTree(traceMapper.toApiDto(TraceContractFixtures.customRepresentationTrace())));
        Map<String, Object> enumCatalog = new LinkedHashMap<>();
        enumCatalog.put("relationTypes", List.of(RelationType.values()));
        enumCatalog.put("optimizationRules", List.of(OptimizationRule.values()));
        enumCatalog.put("pascalFragmentTypes", List.of(PascalFragmentType.values()));
        enumCatalog.put("jasminFragmentTypes", List.of(JasminFragmentType.values()));
        documents.put(ENUMS_EXPECTED, objectMapper.valueToTree(enumCatalog));
        return documents;
    }

    /**
     * Reads checked-in expectations without regenerating them, so stale contract output fails the
     * test.
     */
    public static Map<String, JsonNode> expectedDocuments(ObjectMapper objectMapper) throws IOException {
        Map<String, JsonNode> documents = new LinkedHashMap<>();
        for (String name :
                List.of(ASSIGNMENT_EXPECTED, OPTIMIZATION_EXPECTED, CUSTOM_REPRESENTATION_EXPECTED, ENUMS_EXPECTED)) {
            try (InputStream fixture =
                    TraceContractJson.class.getResourceAsStream(CONTRACT_RESOURCE_DIRECTORY + name)) {
                if (fixture == null) {
                    throw new IOException("Missing contract expectation: " + name);
                }
                documents.put(name, objectMapper.readTree(fixture));
            }
        }
        return documents;
    }

    /** Explicitly updates only *.expected.json files. Domain inputs are never overwritten. */
    public static void main(String[] arguments) throws IOException {
        Path directory = Path.of(arguments[0]);
        Files.createDirectories(directory);
        JsonMapper objectMapper = JsonMapper.builder().build();
        CompilationTraceDtoMapper traceMapper = Mappers.getMapper(CompilationTraceDtoMapper.class);
        for (Map.Entry<String, JsonNode> document :
                generatedDocuments(objectMapper, traceMapper).entrySet()) {
            // Stable encoding and file line endings keep generated diffs consistent across hosts.
            String json = objectMapper
                            .writerWithDefaultPrettyPrinter()
                            .writeValueAsString(document.getValue())
                            .replace("\r\n", "\n")
                    + "\n";
            Files.writeString(directory.resolve(document.getKey()), json, StandardCharsets.UTF_8);
        }
    }
}
