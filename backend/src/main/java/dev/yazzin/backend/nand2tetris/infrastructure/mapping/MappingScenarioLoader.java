package dev.yazzin.backend.nand2tetris.infrastructure.mapping;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingCaseDefinition;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingRamCell;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenario;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenarioSet;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenarioValue;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.infrastructure.vm.VmInstructionParser;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Loads bundled mapping scenarios into domain values before validation requests are served. */
public final class MappingScenarioLoader {
    private static final String RESOURCE_DIRECTORY = "/mapping-scenarios/";
    private static final String INDEX_RESOURCE = RESOURCE_DIRECTORY + "index.json";
    private static final String COMMON_RAM_RESOURCE = RESOURCE_DIRECTORY + "common-ram.json";
    private final VmInstructionParser vmInstructionParser = new VmInstructionParser();
    private final JsonMapper scenarioMapper = JsonMapper.builder()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();

    // Scenario catalog

    /** Reads every listed scenario file in a fixed order and fails startup on missing or invalid resources. */
    public List<MappingScenarioSet> loadScenarioSets() {
        // The index gives the file order. Shared RAM cells apply to every case.
        String[] resourceNames = readResource(INDEX_RESOURCE, String[].class);
        Map<MappingScenarioValue, MappingRamCell> commonRamCells = loadCommonRamCells();

        // Load one set of test programs per mapping pattern.
        List<MappingScenarioSet> scenarioSets = new ArrayList<>();
        for (String resourceName : resourceNames) {
            String resourcePath = RESOURCE_DIRECTORY + resourceName;
            MappingScenarioSet scenarioSet = loadScenarioSet(resourcePath, commonRamCells);
            scenarioSets.add(scenarioSet);
        }

        // Keep the loaded catalog fixed for validation requests.
        List<MappingScenarioSet> scenarioSetSnapshot = List.copyOf(scenarioSets);
        return scenarioSetSnapshot;
    }

    /** Loads the RAM defaults applied to every case unless the case defines the same address. */
    private Map<MappingScenarioValue, MappingRamCell> loadCommonRamCells() {
        RamCellResource[] ramResources = readResource(COMMON_RAM_RESOURCE, RamCellResource[].class);

        // Use the address as the key so a case can replace a shared cell.
        Map<MappingScenarioValue, MappingRamCell> commonRamCells = new LinkedHashMap<>();
        for (RamCellResource ramResource : ramResources) {
            MappingRamCell ramCell = toRamCell(ramResource);
            commonRamCells.put(ramCell.address(), ramCell);
        }
        return commonRamCells;
    }

    /** Converts a resource into the ordered test programs selected for its mapping pattern. */
    private MappingScenarioSet loadScenarioSet(
            String resourcePath, Map<MappingScenarioValue, MappingRamCell> commonRamCells) {
        ScenarioResource scenarioResource = readResource(resourcePath, ScenarioResource.class);

        // Build the test programs and keep them under the pattern from this file.
        try {
            List<MappingScenario> testPrograms = scenarioResource.testPrograms().stream()
                    .map(testProgram -> toScenario(testProgram, commonRamCells))
                    .toList();
            return new MappingScenarioSet(scenarioResource.vmPatternKey(), testPrograms);
        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException("Invalid mapping scenario resource: " + resourcePath, exception);
        }
    }

    // VM programs and RAM cases

    /** Restores the typed VM module and prepares the full RAM definitions for its cases. */
    private MappingScenario toScenario(
            ProgramResource testProgram, Map<MappingScenarioValue, MappingRamCell> commonRamCells) {
        // Parse the VM text into instructions the compiler can use.
        List<VmInstruction> vmInstructions = testProgram.vmInstructions().stream()
                .map(vmInstructionParser::parseInstruction)
                .toList();
        VmModule vmModule = new VmModule(testProgram.moduleName(), vmInstructions);

        // Combine shared and case-specific RAM cells for each test.
        List<MappingCaseDefinition> testCases = testProgram.testCases().stream()
                .map(testCase -> toCaseDefinition(testCase, commonRamCells))
                .toList();

        // Use an empty list when the resource omits static reservations.
        List<String> reservedRamSymbols = testProgram.reservedRamSymbols();
        return new MappingScenario(vmModule, reservedRamSymbols == null ? List.of() : reservedRamSymbols, testCases);
    }

    /** Gives case-specific RAM values precedence over shared values for the same cell. */
    private MappingCaseDefinition toCaseDefinition(
            CaseResource testCase, Map<MappingScenarioValue, MappingRamCell> commonRamCells) {
        // Copy the shared cells so changes apply only to this case.
        Map<MappingScenarioValue, MappingRamCell> ramCells = new LinkedHashMap<>(commonRamCells);

        // A cell defined in this case replaces any shared cell at the same address.
        for (RamCellResource ramResource : testCase.ramCells()) {
            MappingRamCell ramCell = toRamCell(ramResource);
            ramCells.put(ramCell.address(), ramCell);
        }
        return new MappingCaseDefinition(testCase.name(), List.copyOf(ramCells.values()));
    }

    /** Converts a resource cell and keeps a null expected value as an observation without a check. */
    private MappingRamCell toRamCell(RamCellResource ramResource) {
        MappingScenarioValue ramAddress = readScenarioValue(ramResource.address());
        MappingScenarioValue initialValue = readScenarioValue(ramResource.initialValue());

        // An observed cell can have a start value without a required end value.
        JsonNode expectedNode = ramResource.expectedValue();
        MappingScenarioValue expectedValue =
                expectedNode == null || expectedNode.isNull() ? null : readScenarioValue(expectedNode);
        return new MappingRamCell(ramAddress, initialValue, expectedValue);
    }

    /** Reads a literal JSON number or a symbol whose address will be available after assembly. */
    private MappingScenarioValue readScenarioValue(JsonNode value) {
        if (value.isIntegralNumber() && value.canConvertToInt()) {
            return new MappingScenarioValue.Literal(value.intValue());
        }

        // Keep symbol names for lookup after assembly.
        if (value.isString()) {
            return new MappingScenarioValue.Symbol(value.stringValue());
        }
        throw new IllegalArgumentException("Expected a number or symbol in mapping RAM: " + value);
    }

    // Resource reading

    /** Reads trusted classpath data without exposing file access or JSON dependencies to Domain. */
    private <T> T readResource(String resourcePath, Class<T> resourceType) {
        try (InputStream input = getClass().getResourceAsStream(resourcePath)) {
            if (input == null) {
                throw new IllegalStateException("Missing mapping scenario resource: " + resourcePath);
            }

            // Read the JSON as the type used for this resource.
            T resource = scenarioMapper.readValue(input, resourceType);
            return resource;
        } catch (IOException | JacksonException | IllegalArgumentException exception) {
            throw new IllegalStateException("Cannot load mapping scenario resource: " + resourcePath, exception);
        }
    }

    // JSON file structure

    /** Describes a resource file with the test programs for one mapping pattern. */
    private record ScenarioResource(
            @JsonProperty(value = "vmPatternKey", required = true)
            String vmPatternKey,

            @JsonProperty(value = "testPrograms", required = true)
            List<ProgramResource> testPrograms) {}

    /** Stores a module as VM text, with optional static reservations and its cases. */
    private record ProgramResource(
            @JsonProperty(value = "moduleName", required = true)
            String moduleName,

            @JsonProperty(value = "vmInstructions", required = true)
            List<String> vmInstructions,

            @JsonProperty("reservedRamSymbols") List<String> reservedRamSymbols,

            @JsonProperty(value = "testCases", required = true)
            List<CaseResource> testCases) {}

    /** Lists the RAM entries specific to a named case. */
    private record CaseResource(
            @JsonProperty(value = "name", required = true) String name,

            @JsonProperty(value = "ramCells", required = true)
            List<RamCellResource> ramCells) {}

    /** Keeps literal numbers and symbolic addresses distinct while reading JSON. */
    private record RamCellResource(
            @JsonProperty(value = "address", required = true)
            JsonNode address,

            @JsonProperty(value = "initialValue", required = true)
            JsonNode initialValue,

            @JsonProperty(value = "expectedValue", required = true)
            JsonNode expectedValue) {}
}
