package dev.yazzin.backend.nand2tetris.presentation.controller;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.VmHackMappingDto;
import dev.yazzin.backend.nand2tetris.presentation.request.VmHackMappingValidationRequest;
import dev.yazzin.backend.nand2tetris.presentation.response.MappingValidationResponse;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.MockMvcPrint;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@Tag("hack-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Branch mapping validation with the official CPU worker")
class BranchMappingValidationRuntimeTest {
    private static final String LABEL_PATTERN = "label {label}";
    private static final String GOTO_PATTERN = "goto {label}";
    private static final String IF_GOTO_PATTERN = "if-goto {label}";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @ParameterizedTest
    @CsvSource({"label {label}, 4", "goto {label}, 4", "if-goto {label}, 20"})
    @DisplayName("Local branch mappings pass both target positions and every stack condition")
    void validatesLocalBranchMapping(String pattern, int expectedCaseCount) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping mapping = localMapping(pattern);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isTrue();
        assertThat(response.cases()).hasSize(expectedCaseCount).allSatisfy(testCase -> {
            assertThat(testCase.passed()).as(testCase.name()).isTrue();
            assertThat(testCase.stopReason()).isEqualTo("COMPLETED");
            assertThat(testCase.actualProgramCounter()).isEqualTo(testCase.expectedProgramCounter());
        });
        assertThat(response.cases()).extracting(testCase -> testCase.name()).doesNotHaveDuplicates();
    }

    @ParameterizedTest
    @ValueSource(strings = {LABEL_PATTERN, GOTO_PATTERN, IF_GOTO_PATTERN})
    @DisplayName("Branch validation accepts descriptive placeholder names and surrounding whitespace")
    void acceptsRenamedLabelParameter(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(pattern);
        String submittedPattern = "  " + pattern.replace("{label}", "{targetLabel}") + "  ";
        List<String> instructions = correctMapping.hack().stream()
                .map(line -> line.replace("{label}", "{targetLabel}"))
                .toList();
        VmHackMapping mapping = new VmHackMapping(submittedPattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {LABEL_PATTERN, GOTO_PATTERN, IF_GOTO_PATTERN})
    @DisplayName("An inert mapping cannot satisfy label or jump behavior")
    void rejectsInertMapping(String pattern) throws Exception {
        // Arrange
        VmHackMapping mapping = new VmHackMapping(pattern, List.of("@0"));

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .singleElement()
                .satisfies(testCase -> assertThat(testCase.passed()).isFalse());
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 16, 64})
    @DisplayName("An undefined label cannot pass by resolving to an automatic RAM variable")
    void rejectsMissingLabelAtDifferentProgramLengths(int paddingCount) throws Exception {
        // Arrange
        List<String> paddingInstructions = Collections.nCopies(paddingCount, "@0");
        VmHackMapping mapping = new VmHackMapping(LABEL_PATTERN, paddingInstructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases()).singleElement().satisfies(testCase -> {
            assertThat(testCase.passed()).isFalse();
            assertThat(testCase.stopReason()).isEqualTo("INVALID_PC");
            assertThat(testCase.actualProgramCounter()).isEqualTo(16);
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {LABEL_PATTERN, GOTO_PATTERN, IF_GOTO_PATTERN})
    @DisplayName("Ignoring the supplied target fails branch validation")
    void rejectsWrongTarget(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(pattern);
        List<String> instructions = correctMapping.hack().stream()
                .map(line -> line.replace("{label}", "{label}.wrong"))
                .toList();
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
    }

    @ParameterizedTest
    @ValueSource(strings = {"JEQ", "JGT", "JLT", "JMP"})
    @DisplayName("If-goto rejects inverted, sign-only and unconditional jump conditions")
    void rejectsWrongCondition(String replacementJump) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(IF_GOTO_PATTERN);
        List<String> instructions = correctMapping.hack().stream()
                .map(line -> line.replace("JNE", replacementJump))
                .toList();
        assertThat(instructions).isNotEqualTo(correctMapping.hack());
        VmHackMapping mapping = new VmHackMapping(IF_GOTO_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .singleElement()
                .satisfies(testCase -> assertThat(testCase.passed()).isFalse());
    }

    @ParameterizedTest
    @ValueSource(strings = {LABEL_PATTERN, GOTO_PATTERN, IF_GOTO_PATTERN})
    @DisplayName("Correct branch destinations cannot hide an incorrect stack pointer")
    void rejectsWrongStackPointer(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<String> instructions = new ArrayList<>(List.of("@SP", "M=M+1"));
        VmHackMapping correctMapping = localMapping(pattern);
        instructions.addAll(correctMapping.hack());
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .singleElement()
                .satisfies(testCase -> assertThat(testCase.passed()).isFalse());
    }

    @ParameterizedTest
    @ValueSource(strings = {LABEL_PATTERN, GOTO_PATTERN, IF_GOTO_PATTERN})
    @DisplayName("Branch mappings must preserve temporary VM registers")
    void rejectsUnrelatedRamWrite(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<String> instructions = new ArrayList<>(List.of("@R5", "M=0"));
        VmHackMapping correctMapping = localMapping(pattern);
        instructions.addAll(correctMapping.hack());
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .singleElement()
                .satisfies(testCase -> assertThat(testCase.passed()).isFalse());
    }

    @Test
    @DisplayName("If-goto may clear its consumed stack cell and use scratch registers")
    void allowsConsumedCellAndScratchWrites() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(IF_GOTO_PATTERN);
        List<String> modifiedInstructions = new ArrayList<>(List.of("@R13", "M=0"));
        for (String instruction : correctMapping.hack()) {
            modifiedInstructions.add(instruction);
            if (instruction.equals("D=M")) {
                modifiedInstructions.add("M=0");
            }
        }
        assertThat(modifiedInstructions).hasSize(correctMapping.hack().size() + 3);
        VmHackMapping mapping = new VmHackMapping(IF_GOTO_PATTERN, modifiedInstructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isTrue();
    }

    /** Reads a developer-provided template after checking that local mappings are available. */
    private VmHackMapping localMapping(String pattern) {
        ClasspathVmHackMappingSource mappingSource = new ClasspathVmHackMappingSource();
        List<VmHackMapping> mappings = mappingSource.loadMappings();
        VmHackMapping selectedMapping = mappings.stream()
                .filter(mapping -> mapping.vm().equals(pattern))
                .findFirst()
                .orElseThrow();
        return selectedMapping;
    }

    /** Exercises compilation, CPU execution and response conversion through the validation endpoint. */
    private MappingValidationResponse validate(VmHackMapping mapping) throws Exception {
        VmHackMappingDto mappingDto = new VmHackMappingDto(mapping.vm(), mapping.hack());
        VmHackMappingValidationRequest request = new VmHackMappingValidationRequest(mappingDto);
        String requestJson = objectMapper.writeValueAsString(request);
        MvcResult result = mockMvc.perform(post("/api/mappings/vm-hack/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andReturn();
        String responseJson = result.getResponse().getContentAsString();
        assertThat(result.getResolvedException()).isNull();
        assertThat(result.getResponse().getStatus()).as(responseJson).isEqualTo(200);
        MappingValidationResponse response = objectMapper.readValue(responseJson, MappingValidationResponse.class);
        return response;
    }
}
