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
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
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
@DisplayName("Push and pop validation with the official CPU worker")
class MemoryMappingValidationRuntimeTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @ParameterizedTest
    @MethodSource("memoryPatterns")
    @DisplayName("Local memory mappings pass their stack, segment and storage cases")
    void validatesLocalMemoryMapping(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping mapping = localMapping(pattern);
        int expectedCount = pattern.contains("constant") ? 6 : pattern.contains("pointer") ? 4 : 30;

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isTrue();
        assertThat(response.cases()).hasSize(expectedCount).allSatisfy(testCase -> {
            assertThat(testCase.passed()).as(testCase.name()).isTrue();
            assertThat(testCase.stopReason()).isEqualTo("COMPLETED");
            assertThat(testCase.actualProgramCounter()).isEqualTo(testCase.expectedProgramCounter());
        });
        assertThat(response.cases()).extracting(testCase -> testCase.name()).doesNotHaveDuplicates();
    }

    @ParameterizedTest
    @MethodSource("memoryPatterns")
    @DisplayName("A template without a stack effect fails every memory case")
    void rejectsInertMemoryMapping(String pattern) throws Exception {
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
    @MethodSource("memoryPatterns")
    @DisplayName("A correct memory value cannot hide an incorrect stack pointer")
    void rejectsWrongStackPointer(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<String> instructions = new ArrayList<>(localMapping(pattern).hack());
        instructions.addAll(List.of("@SP", "M=M+1"));
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .singleElement()
                .satisfies(testCase -> assertThat(testCase.ramChecks())
                        .singleElement()
                        .satisfies(check -> {
                            assertThat(check.address()).isZero();
                            assertThat(check.passed()).isFalse();
                        }));
    }

    @ParameterizedTest
    @MethodSource("indexedPatterns")
    @DisplayName("Replacing the operand with zero fails the nonzero index or constant cases")
    void rejectsIgnoredOperand(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = localMapping(pattern);
        String parameter = pattern.split(" ")[2];
        List<String> instructions = localMapping.hack().stream()
                .map(line -> line.replace(parameter, "0"))
                .toList();
        assertThat(instructions).isNotEqualTo(localMapping.hack());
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
    @CsvSource({
        "push pointer 0, THIS, THAT",
        "push pointer 1, THAT, THIS",
        "pop pointer 0, THIS, THAT",
        "pop pointer 1, THAT, THIS"
    })
    @DisplayName("Pointer variants cannot substitute the other segment pointer")
    void rejectsWrongPointer(String pattern, String correctPointer, String wrongPointer) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = localMapping(pattern);
        List<String> instructions = localMapping.hack().stream()
                .map(line -> line.replace(correctPointer, wrongPointer))
                .toList();
        assertThat(instructions).isNotEqualTo(localMapping.hack());
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
    }

    @ParameterizedTest
    @CsvSource({
        "push local {index}, LCL, ARG",
        "pop local {index}, LCL, ARG",
        "push this {index}, THIS, THAT",
        "pop this {index}, THIS, THAT"
    })
    @DisplayName("Memory mappings cannot read or write a different segment")
    void rejectsWrongSegment(String pattern, String correctBase, String wrongBase) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = localMapping(pattern);
        List<String> instructions = localMapping.hack().stream()
                .map(line -> line.replace(correctBase, wrongBase))
                .toList();
        assertThat(instructions).isNotEqualTo(localMapping.hack());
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
    @CsvSource({
        "push static {index}, 16",
        "pop static {index}, 16",
        "push static {index}, 19",
        "pop static {index}, 19",
        "push static {index}, Main.{index}",
        "pop static {index}, Main.{index}"
    })
    @DisplayName("Static mappings must use the resolved cell for the requested class and index")
    void rejectsWrongStaticAddress(String pattern, String wrongAddress) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = localMapping(pattern);
        List<String> instructions = localMapping.hack().stream()
                .map(line -> line.replace("{class}.{index}", wrongAddress))
                .toList();
        assertThat(instructions).isNotEqualTo(localMapping.hack());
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
    @CsvSource({"push static {index}", "pop static {index}"})
    @DisplayName("Static mappings cannot use the cell reserved for a different index")
    void rejectsWrongStaticIndex(String pattern) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = localMapping(pattern);
        List<String> instructions = localMapping.hack().stream()
                .flatMap(line -> line.equals("@{class}.{index}") ? Stream.of(line, "A=A+1") : Stream.of(line))
                .toList();
        assertThat(instructions).isNotEqualTo(localMapping.hack());
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases()).singleElement().satisfies(testCase -> {
            assertThat(testCase.name()).contains("static Main.0 ");
            assertThat(testCase.passed()).isFalse();
        });
    }

    @Test
    @DisplayName("Pop may change the discarded stack cell and scratch registers")
    void permitsDiscardedStackAndScratchWrites() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = localMapping("pop temp {index}");
        List<String> instructions = new ArrayList<>(localMapping.hack());
        instructions.addAll(List.of("@SP", "A=M", "M=0", "@R13", "M=-1", "@R14", "M=-1", "@R15", "M=-1"));
        VmHackMapping mapping = new VmHackMapping(localMapping.vm(), instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isTrue();
        assertThat(response.cases())
                .allSatisfy(testCase -> assertThat(testCase.passed()).isTrue());
    }

    @ParameterizedTest
    @CsvSource({"pop pointer 0, THIS", "pop pointer 1, THAT"})
    @DisplayName("Consuming the stack without updating the pointer cannot pass")
    void rejectsMissingPointerWrite(String pattern, String pointer) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        VmHackMapping localMapping = localMapping(pattern);
        List<String> instructions = localMapping.hack().stream()
                .map(line -> line.replace(pointer, "R13"))
                .toList();
        assertThat(instructions).isNotEqualTo(localMapping.hack());
        VmHackMapping mapping = new VmHackMapping(pattern, instructions);

        // Act
        MappingValidationResponse response = validate(mapping);

        // Assert
        assertThat(response.passed()).isFalse();
        assertThat(response.cases())
                .singleElement()
                .satisfies(testCase -> assertThat(testCase.passed()).isFalse());
    }

    /** Lists every allowed memory pattern without storing mapping solutions. */
    private static Stream<String> memoryPatterns() {
        Stream<String> patterns = Stream.of(
                "push constant {value}",
                "push local {index}",
                "push argument {index}",
                "push this {index}",
                "push that {index}",
                "push temp {index}",
                "push pointer 0",
                "push pointer 1",
                "push static {index}",
                "pop local {index}",
                "pop argument {index}",
                "pop this {index}",
                "pop that {index}",
                "pop temp {index}",
                "pop pointer 0",
                "pop pointer 1",
                "pop static {index}");
        return patterns;
    }

    /** Selects numeric operands whose templates can be replaced with a literal zero. */
    private static Stream<String> indexedPatterns() {
        Stream<String> indexedPatterns =
                memoryPatterns().filter(pattern -> !pattern.contains("pointer") && !pattern.contains("static"));
        return indexedPatterns;
    }

    /** Reads a developer-provided template after the test's local-mapping assumption has passed. */
    private VmHackMapping localMapping(String pattern) {
        VmHackMapping localMapping = new ClasspathVmHackMappingSource()
                .loadMappings().stream()
                        .filter(mapping -> mapping.vm().equals(pattern))
                        .findFirst()
                        .orElseThrow();
        return localMapping;
    }

    /** Sends a mapping through compilation and the CPU worker, then reads the API's checks. */
    private MappingValidationResponse validate(VmHackMapping mapping) throws Exception {
        VmHackMappingValidationRequest request =
                new VmHackMappingValidationRequest(new VmHackMappingDto(mapping.vm(), mapping.hack()));
        MvcResult result = mockMvc.perform(post("/api/mappings/vm-hack/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andReturn();
        assertThat(result.getResolvedException()).isNull();
        assertThat(result.getResponse().getStatus())
                .as(result.getResponse().getContentAsString())
                .isEqualTo(200);
        MappingValidationResponse response =
                objectMapper.readValue(result.getResponse().getContentAsString(), MappingValidationResponse.class);
        return response;
    }
}
