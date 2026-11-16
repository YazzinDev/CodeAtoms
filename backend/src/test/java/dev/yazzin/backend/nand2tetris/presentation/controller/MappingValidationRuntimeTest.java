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
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc(print = MockMvcPrint.NONE)
@Tag("hack-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Mapping validation API using the packaged official CPU worker")
class MappingValidationRuntimeTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @ParameterizedTest
    @CsvSource({
        "add, 5, 257, 3,",
        "sub, 6, 257, 3,",
        "and, 5, 257, 3,",
        "or, 5, 257, 3,",
        "neg, 4, 258, 7, -7",
        "not, 4, 258, 0, -1",
        "eq, 25, 257, -32768,",
        "lt, 25, 257, -32768,",
        "gt, 25, 257, -32768,"
    })
    @DisplayName("An inert template reports unchanged RAM and fails each supported mapping")
    void rejectsInertMapping(
            String vmPattern, int caseCount, int expectedStackPointer, int initialTopValue, Integer expectedTopValue)
            throws Exception {
        // Arrange
        VmHackMapping mapping = new VmHackMapping(vmPattern, List.of("@0"));

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.vmPattern()).isEqualTo(vmPattern);
        assertThat(response.cases()).hasSize(caseCount).allSatisfy(testCase -> {
            assertThat(testCase.stopReason()).isEqualTo("COMPLETED");
            assertThat(testCase.executedCycles()).isEqualTo(1);
        });
        assertThat(response.cases().getFirst().passed()).isFalse();
        assertThat(response.cases().getFirst().ramChecks()).anySatisfy(check -> {
            assertThat(check.address()).isEqualTo(0);
            assertThat(check.expectedValue()).isEqualTo(expectedStackPointer);
            assertThat(check.actualValue()).isEqualTo(258);
        });
        assertThat(response.cases().getFirst().ramChecks()).anySatisfy(check -> {
            assertThat(check.address()).isEqualTo(257);
            assertThat(check.initialValue()).isEqualTo(initialTopValue);
            assertThat(check.actualValue()).isEqualTo(initialTopValue);
            assertThat(check.expectedValue()).isEqualTo(expectedTopValue);
            assertThat(check.passed()).isEqualTo(expectedTopValue == null ? null : expectedTopValue == initialTopValue);
        });
    }

    @Test
    @DisplayName("An endless mapping returns a cycle limit result for every case")
    void stopsLoopingMapping() throws Exception {
        // Arrange
        VmHackMapping mapping = new VmHackMapping("add", List.of("(LOOP)", "@LOOP", "0;JMP"));

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases()).hasSize(5).allSatisfy(testCase -> {
            assertThat(testCase.stopReason()).isEqualTo("CYCLE_LIMIT_EXCEEDED");
            assertThat(testCase.executedCycles()).isEqualTo(10000);
        });
    }

    @Test
    @DisplayName("A jump past the test program fails without executing unrelated ROM")
    void rejectsOutOfProgramJump() throws Exception {
        // Arrange
        VmHackMapping mapping = new VmHackMapping("add", List.of("@9999", "0;JMP"));

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases()).allSatisfy(testCase -> {
            assertThat(testCase.stopReason()).isEqualTo("INVALID_PC");
            assertThat(testCase.actualProgramCounter()).isEqualTo(9999);
        });
    }

    @ParameterizedTest
    @CsvSource({"add, 5", "sub, 6", "and, 5", "or, 5", "neg, 4", "not, 4", "eq, 25", "lt, 25", "gt, 25"})
    @DisplayName("Local arithmetic mappings pass their operand, stack and storage checks")
    void validatesLocalArithmeticMapping(String vmPattern, int caseCount) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping mapping = new ClasspathVmHackMappingSource()
                .loadMappings().stream()
                        .filter(candidate -> candidate.vm().equals(vmPattern))
                        .findFirst()
                        .orElseThrow();

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isTrue();
        assertThat(response.vmPattern()).isEqualTo(vmPattern);
        assertThat(response.cases()).hasSize(caseCount).allSatisfy(testCase -> {
            assertThat(testCase.passed()).isTrue();
            assertThat(testCase.actualProgramCounter()).isEqualTo(testCase.expectedProgramCounter());
            assertThat(testCase.ramChecks())
                    .filteredOn(check -> check.expectedValue() != null)
                    .allSatisfy(check -> assertThat(check.passed()).isTrue());
        });
    }

    @ParameterizedTest
    @CsvSource({
        "add, SP", "add, R5", "sub, SP", "sub, R5", "and, SP", "and, R5",
        "or, SP", "or, R5", "neg, SP", "neg, R5", "not, SP", "not, R5",
        "eq, SP", "eq, R5", "lt, SP", "lt, R5", "gt, SP", "gt, R5"
    })
    @DisplayName("Correct arithmetic cannot hide an incorrect stack pointer or changed temp cell")
    void rejectsCorruptedVmStorage(String vmPattern, String symbol) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = new ClasspathVmHackMappingSource()
                .loadMappings().stream()
                        .filter(candidate -> candidate.vm().equals(vmPattern))
                        .findFirst()
                        .orElseThrow();
        List<String> modifiedLines = new ArrayList<>(localMapping.hack());
        modifiedLines.add("@" + symbol);
        modifiedLines.add("M=M+1");
        VmHackMapping incorrectMapping = new VmHackMapping(vmPattern, modifiedLines);

        // Act
        MappingValidationResponse response = validate(incorrectMapping);

        // Assert
        int changedAddress = symbol.equals("SP") ? 0 : 5;
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .allSatisfy(testCase -> assertThat(testCase.ramChecks()).anySatisfy(check -> {
                    assertThat(check.address()).isEqualTo(changedAddress);
                    assertThat(check.passed()).isFalse();
                }));
    }

    @ParameterizedTest
    @CsvSource({
        "sub, add, 256, 4, 10",
        "and, or, 256, 2, 7",
        "or, and, 256, 7, 2",
        "neg, not, 257, -7, -8",
        "not, neg, 257, -1, 0",
        "eq, lt, 256, -1, 0",
        "lt, eq, 256, 0, -1",
        "gt, eq, 256, 0, -1"
    })
    @DisplayName("Using another operation's code reports the expected and actual result")
    void rejectsWrongOperation(
            String vmPattern, String submittedOperation, int resultAddress, int expectedValue, int actualValue)
            throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping otherOperation = new ClasspathVmHackMappingSource()
                .loadMappings().stream()
                        .filter(candidate -> candidate.vm().equals(submittedOperation))
                        .findFirst()
                        .orElseThrow();
        VmHackMapping incorrectMapping = new VmHackMapping(vmPattern, otherOperation.hack());

        // Act
        MappingValidationResponse response = validate(incorrectMapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases().getFirst().ramChecks()).anySatisfy(check -> {
            assertThat(check.address()).isEqualTo(resultAddress);
            assertThat(check.expectedValue()).isEqualTo(expectedValue);
            assertThat(check.actualValue()).isEqualTo(actualValue);
            assertThat(check.passed()).isFalse();
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {"eq", "lt", "gt"})
    @DisplayName("Comparison results must be -1 or 0 instead of a positive truth value")
    void rejectsPositiveComparisonResult(String vmPattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = new ClasspathVmHackMappingSource()
                .loadMappings().stream()
                        .filter(candidate -> candidate.vm().equals(vmPattern))
                        .findFirst()
                        .orElseThrow();
        List<String> modifiedLines = new ArrayList<>(localMapping.hack());
        modifiedLines.addAll(List.of("@SP", "A=M-1", "M=1"));
        VmHackMapping incorrectMapping = new VmHackMapping(vmPattern, modifiedLines);

        // Act
        MappingValidationResponse response = validate(incorrectMapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases()).hasSize(25).allSatisfy(testCase -> {
            int initialStackPointer = testCase.ramChecks().stream()
                    .filter(check -> check.address() == 0)
                    .findFirst()
                    .orElseThrow()
                    .initialValue();
            assertThat(testCase.ramChecks()).anySatisfy(check -> {
                assertThat(check.address()).isEqualTo(initialStackPointer - 2);
                assertThat(check.expectedValue()).isIn(-1, 0);
                assertThat(check.actualValue()).isEqualTo(1);
                assertThat(check.passed()).isFalse();
            });
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {"neg", "not"})
    @DisplayName("A unary mapping must preserve the stack value below its operand")
    void rejectsChangedStackNeighbor(String vmPattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = new ClasspathVmHackMappingSource()
                .loadMappings().stream()
                        .filter(candidate -> candidate.vm().equals(vmPattern))
                        .findFirst()
                        .orElseThrow();
        List<String> modifiedLines = new ArrayList<>(localMapping.hack());
        modifiedLines.addAll(List.of("@SP", "A=M-1", "A=A-1", "M=M+1"));
        VmHackMapping incorrectMapping = new VmHackMapping(vmPattern, modifiedLines);

        // Act
        MappingValidationResponse response = validate(incorrectMapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases()).allSatisfy(testCase -> {
            int initialStackPointer = testCase.ramChecks().stream()
                    .filter(check -> check.address() == 0)
                    .findFirst()
                    .orElseThrow()
                    .initialValue();
            assertThat(testCase.ramChecks()).anySatisfy(check -> {
                assertThat(check.address()).isEqualTo(initialStackPointer - 2);
                assertThat(check.expectedValue()).isEqualTo(88);
                assertThat(check.actualValue()).isEqualTo(89);
                assertThat(check.passed()).isFalse();
            });
        });
    }

    /** Sends one mapping through the API, compiler and real CPU worker and reads the returned test results. */
    private MappingValidationResponse validate(VmHackMapping mapping) throws Exception {
        VmHackMappingValidationRequest request =
                new VmHackMappingValidationRequest(new VmHackMappingDto(mapping.vm(), mapping.hack()));
        MvcResult mvcResult = mockMvc.perform(post("/api/mappings/vm-hack/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andReturn();
        MockHttpServletResponse response = mvcResult.getResponse();
        Exception executionFailure = mvcResult.getResolvedException();
        assertThat(executionFailure)
                .as("CPU execution failure: %s", executionFailure == null ? "none" : executionFailure.getCause())
                .isNull();
        assertThat(response.getStatus()).as("Validation HTTP status").isEqualTo(200);
        return objectMapper.readValue(response.getContentAsString(), MappingValidationResponse.class);
    }
}
