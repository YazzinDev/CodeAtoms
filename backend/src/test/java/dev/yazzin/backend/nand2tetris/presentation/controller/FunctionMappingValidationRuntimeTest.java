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
@DisplayName("Function command validation with the official CPU worker")
class FunctionMappingValidationRuntimeTest {
    private static final String FUNCTION_PATTERN = "function {functionName} {localCount}";
    private static final String CALL_PATTERN = "call {functionName} {argumentCount}";
    private static final String RETURN_PATTERN = "return";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @ParameterizedTest
    @CsvSource({"function {functionName} {localCount}, 12", "call {functionName} {argumentCount}, 12", "return, 80"})
    @DisplayName("Local function mappings pass every initialization, frame and return case")
    void validatesLocalMapping(String pattern, int expectedCaseCount) throws Exception {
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
    @ValueSource(strings = {FUNCTION_PATTERN, CALL_PATTERN, RETURN_PATTERN})
    @DisplayName("Inert templates fail even when a function has no locals or a call has no arguments")
    void rejectsInertMapping(String pattern) throws Exception {
        // Arrange
        VmHackMapping mapping = new VmHackMapping(pattern, List.of("@0"));

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .allSatisfy(testCase -> assertThat(testCase.passed()).isFalse());
    }

    @ParameterizedTest
    @ValueSource(strings = {FUNCTION_PATTERN, CALL_PATTERN})
    @DisplayName("Function commands accept renamed placeholders")
    void acceptsRenamedParameters(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(pattern);
        String submittedPattern = pattern.replace("{functionName}", "{target}")
                .replace("{localCount}", "{count}")
                .replace("{argumentCount}", "{count}");
        List<String> instructions = correctMapping.hack().stream()
                .map(line -> line.replace("{functionName}", "{target}")
                        .replace("{localCount}", "{count}")
                        .replace("{argumentCount}", "{count}"))
                .toList();
        VmHackMapping mapping = new VmHackMapping(submittedPattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {FUNCTION_PATTERN, CALL_PATTERN})
    @DisplayName("Changing the requested function name fails target validation")
    void rejectsWrongFunctionName(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(pattern);
        List<String> instructions = correctMapping.hack().stream()
                .map(line -> line.replace("{functionName}", "{functionName}.wrong"))
                .toList();
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
    }

    @ParameterizedTest
    @CsvSource({
        "function {functionName} {localCount}, {localCount}",
        "call {functionName} {argumentCount}, {argumentCount}"
    })
    @DisplayName("Ignoring the declared local or argument count fails nonzero operand cases")
    void rejectsIgnoredCount(String pattern, String countParameter) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(pattern);
        List<String> instructions = correctMapping.hack().stream()
                .map(line -> line.replace(countParameter, "0"))
                .toList();
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .anySatisfy(testCase -> assertThat(testCase.passed()).isTrue());
    }

    @Test
    @DisplayName("Function local slots must contain zero after initialization")
    void rejectsNonzeroLocals() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(FUNCTION_PATTERN);
        List<String> instructions = correctMapping.hack().stream()
                .map(line -> line.equals("M=0") ? "M=1" : line)
                .toList();
        assertThat(instructions).isNotEqualTo(correctMapping.hack());
        VmHackMapping mapping = new VmHackMapping(FUNCTION_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
    }

    @ParameterizedTest
    @CsvSource({"@THIS, @THAT", "@5, @4", "@RETURN, @0"})
    @DisplayName("Call validates saved pointer order, frame size and the saved return address")
    void rejectsWrongCallFrame(String originalInstruction, String replacementInstruction) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(CALL_PATTERN);
        List<String> instructions = correctMapping.hack().stream()
                .map(line -> line.equals(originalInstruction) ? replacementInstruction : line)
                .toList();
        assertThat(instructions).isNotEqualTo(correctMapping.hack());
        VmHackMapping mapping = new VmHackMapping(CALL_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
    }

    @Test
    @DisplayName("Call must visit its callee before continuing past the mapping")
    void rejectsCallFallthrough() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(CALL_PATTERN);
        List<String> instructions = correctMapping.hack().stream()
                .filter(line -> !line.equals("0;JMP"))
                .toList();
        VmHackMapping mapping = new VmHackMapping(CALL_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases()).allSatisfy(testCase -> {
            assertThat(testCase.ramChecks()).anySatisfy(check -> {
                assertThat(check.address()).isEqualTo(16);
                assertThat(check.actualValue()).isZero();
                assertThat(check.passed()).isFalse();
            });
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {"SP", "LCL", "ARG", "THIS", "THAT"})
    @DisplayName("Return must restore every caller pointer and position the caller stack")
    void rejectsMissingPointerRestoration(String registerName) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(RETURN_PATTERN);
        List<String> instructions = new ArrayList<>(correctMapping.hack());
        String registerReference = "@" + registerName;
        for (int instructionIndex = 0; instructionIndex < instructions.size() - 1; instructionIndex++) {
            if (instructions.get(instructionIndex).equals(registerReference)
                    && instructions.get(instructionIndex + 1).equals("M=D")) {
                instructions.set(instructionIndex + 1, "D=D");
            }
        }
        assertThat(instructions).isNotEqualTo(correctMapping.hack());
        VmHackMapping mapping = new VmHackMapping(RETURN_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
    }

    @Test
    @DisplayName("Return cannot replace a nonzero result with zero")
    void rejectsWrongReturnValue() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(RETURN_PATTERN);
        List<String> instructions = new ArrayList<>(List.of("@SP", "A=M-1", "M=0"));
        instructions.addAll(correctMapping.hack());
        VmHackMapping mapping = new VmHackMapping(RETURN_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
    }

    @Test
    @DisplayName("Return must read the saved ROM address from the correct frame slot")
    void rejectsWrongReturnAddressSlot() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(RETURN_PATTERN);
        List<String> instructions = correctMapping.hack().stream()
                .map(line -> line.equals("@5") ? "@4" : line)
                .toList();
        VmHackMapping mapping = new VmHackMapping(RETURN_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
    }

    @Test
    @DisplayName("Saved return addresses follow the assembled labels when the submitted program grows")
    void resolvesShiftedReturnLabels() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(RETURN_PATTERN);
        List<String> paddingInstructions = Collections.nCopies(7, "@0");
        List<String> instructions = new ArrayList<>(paddingInstructions);
        instructions.addAll(correctMapping.hack());
        VmHackMapping mapping = new VmHackMapping(RETURN_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isTrue();
        assertThat(response.cases()).hasSize(80);
    }

    @Test
    @DisplayName("Return must locate its frame through LCL when the number of active locals changes")
    void rejectsFixedStackDistanceForFrame() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(RETURN_PATTERN);
        List<String> instructions = new ArrayList<>(correctMapping.hack());
        assertThat(instructions.getFirst()).isEqualTo("@LCL");
        instructions.set(0, "@SP");
        instructions.addAll(2, List.of("@3", "D=D-A"));
        VmHackMapping mapping = new VmHackMapping(RETURN_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .filteredOn(testCase -> testCase.name().contains("locals=0"))
                .hasSize(40)
                .allSatisfy(testCase -> assertThat(testCase.passed()).isFalse());
        assertThat(response.cases())
                .filteredOn(testCase -> testCase.name().contains("locals=2"))
                .hasSize(40)
                .allSatisfy(testCase -> assertThat(testCase.passed()).isTrue());
    }

    @Test
    @DisplayName("Return must save its destination before a zero-argument result overwrites that frame cell")
    void rejectsReturnAddressReadAfterResultWrite() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(RETURN_PATTERN);
        List<String> instructions = new ArrayList<>(correctMapping.hack());
        int frameOffsetIndex = instructions.indexOf("@5");
        int savedReturnWriteIndex = instructions.indexOf("@R14") + 1;
        List<String> returnAddressRead =
                new ArrayList<>(instructions.subList(frameOffsetIndex, savedReturnWriteIndex + 1));
        instructions.subList(frameOffsetIndex, savedReturnWriteIndex + 1).clear();
        int resultWriteEnd = instructions.indexOf("@ARG") + 3;
        List<String> lateReturnAddressRead = new ArrayList<>(List.of("@R13", "D=M"));
        lateReturnAddressRead.addAll(returnAddressRead);
        instructions.addAll(resultWriteEnd, lateReturnAddressRead);
        VmHackMapping mapping = new VmHackMapping(RETURN_PATTERN, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .filteredOn(testCase -> testCase.name().contains("arguments=0"))
                .hasSize(40)
                .allSatisfy(testCase -> assertThat(testCase.passed()).isFalse());
        assertThat(response.cases())
                .filteredOn(testCase -> testCase.name().contains("arguments=3"))
                .hasSize(40)
                .allSatisfy(testCase -> assertThat(testCase.passed()).isTrue());
    }

    @Test
    @DisplayName("Return may clear its consumed operand and use scratch registers")
    void allowsConsumedOperandWrites() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(RETURN_PATTERN);
        List<String> instructions = new ArrayList<>(correctMapping.hack());
        int stackPopIndex = instructions.indexOf("AM=M-1");
        assertThat(instructions.get(stackPopIndex + 1)).isEqualTo("D=M");
        instructions.add(stackPopIndex + 2, "M=0");
        List<String> modifiedInstructions = new ArrayList<>(List.of("@R15", "M=0"));
        modifiedInstructions.addAll(instructions);
        VmHackMapping mapping = new VmHackMapping(RETURN_PATTERN, modifiedInstructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {FUNCTION_PATTERN, CALL_PATTERN, RETURN_PATTERN})
    @DisplayName("Function commands must preserve temporary VM registers")
    void rejectsUnrelatedRamWrite(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping correctMapping = localMapping(pattern);
        List<String> instructions = new ArrayList<>(correctMapping.hack());
        int insertionIndex = pattern.equals(FUNCTION_PATTERN) ? 1 : 0;
        instructions.addAll(insertionIndex, List.of("@R5", "M=0"));
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .allSatisfy(testCase -> assertThat(testCase.passed()).isFalse());
    }

    /** Reads a developer-provided mapping after the local fixture availability check. */
    private VmHackMapping localMapping(String pattern) {
        ClasspathVmHackMappingSource mappingSource = new ClasspathVmHackMappingSource();
        List<VmHackMapping> mappings = mappingSource.loadMappings();
        VmHackMapping selectedMapping = mappings.stream()
                .filter(mapping -> mapping.vm().equals(pattern))
                .findFirst()
                .orElseThrow();
        return selectedMapping;
    }

    /** Sends one mapping through compilation and CPU execution and returns its validation report. */
    private MappingValidationResponse validate(VmHackMapping mapping) throws Exception {
        VmHackMappingDto mappingDto = new VmHackMappingDto(mapping.vm(), mapping.hack());
        VmHackMappingValidationRequest request = new VmHackMappingValidationRequest(mappingDto);
        String requestJson = objectMapper.writeValueAsString(request);
        MvcResult result = mockMvc.perform(post("/api/mappings/vm-hack/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestJson))
                .andReturn();
        String responseJson = result.getResponse().getContentAsString();
        Throwable resolvedException = result.getResolvedException();
        Throwable failureCause = resolvedException == null ? null : resolvedException.getCause();
        assertThat(resolvedException)
                .as("%s Cause: %s", responseJson, failureCause)
                .isNull();
        assertThat(result.getResponse().getStatus()).as(responseJson).isEqualTo(200);
        MappingValidationResponse response = objectMapper.readValue(responseJson, MappingValidationResponse.class);
        return response;
    }
}
