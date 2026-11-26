package dev.yazzin.backend.nand2tetris.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.VmHackMappingDto;
import dev.yazzin.backend.nand2tetris.presentation.request.VmHackMappingValidationRequest;
import dev.yazzin.backend.nand2tetris.presentation.response.MappingValidationResponse;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("Mapping validation with the bundled CPU emulator")
class MappingValidationIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @ParameterizedTest
    @ValueSource(
            strings = {
                "add",
                "sub",
                "and",
                "or",
                "neg",
                "not",
                "eq",
                "lt",
                "gt",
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
                "pop static {index}",
                "label {label}",
                "goto {label}",
                "if-goto {label}",
                "function {name} {locals}",
                "call {name} {arguments}",
                "return"
            })
    @DisplayName("Each supported VM pattern runs its CPU scenarios")
    void runsSupportedMappingScenarios(String vmPattern) throws Exception {
        // Arrange
        VmHackMappingDto mapping = new VmHackMappingDto(vmPattern, List.of("@0"));

        // Act
        MockHttpServletResponse response = validate(mapping);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        MappingValidationResponse validation =
                objectMapper.readValue(response.getContentAsString(), MappingValidationResponse.class);
        assertThat(validation.cases()).isNotEmpty();
    }

    @Test
    @DisplayName("The bundled CPU validates negation against the RAM scenarios")
    void validatesNegation() throws Exception {
        // Arrange
        VmHackMappingDto mapping = new VmHackMappingDto("neg", List.of("@SP", "A=M-1", "M=-M"));

        // Act
        MockHttpServletResponse response = validate(mapping);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        MappingValidationResponse validation =
                objectMapper.readValue(response.getContentAsString(), MappingValidationResponse.class);
        assertThat(validation.passed()).isTrue();
    }

    @Test
    @DisplayName("Template syntax is checked before starting the CPU")
    void rejectsInvalidSyntax() throws Exception {
        // Arrange
        VmHackMappingDto mapping = new VmHackMappingDto("add", List.of("D=BAD"));

        // Act
        MockHttpServletResponse response = validate(mapping);

        // Assert
        assertThat(response.getStatus()).isEqualTo(422);
        assertThat(response.getContentAsString()).contains("INVALID_VM_HACK_MAPPING", "D=BAD");
    }

    @Test
    @DisplayName("Unknown VM commands are rejected before execution")
    void rejectsUnsupportedVariant() throws Exception {
        // Arrange
        VmHackMappingDto mapping = new VmHackMappingDto("unknown", List.of("@0"));

        // Act
        MockHttpServletResponse response = validate(mapping);

        // Assert
        assertThat(response.getStatus()).isEqualTo(422);
        assertThat(response.getContentAsString()).contains("INVALID_VM_HACK_MAPPING");
    }

    @Test
    @DisplayName("A static variable cannot be replaced by a ROM label in the submitted template")
    void rejectsStaticVariableDeclaredAsLabel() throws Exception {
        // Arrange
        VmHackMappingDto mapping = new VmHackMappingDto("push static {index}", List.of("(Main.{index})", "@0"));

        // Act
        MockHttpServletResponse response = validate(mapping);

        // Assert
        assertThat(response.getStatus()).isEqualTo(422);
        assertThat(response.getContentAsString()).contains("Static test symbols must refer to RAM variables");
    }

    /** Submits a mapping to the validation endpoint. */
    private MockHttpServletResponse validate(VmHackMappingDto mapping) throws Exception {
        return mockMvc.perform(post("/api/mappings/vm-hack/validate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VmHackMappingValidationRequest(mapping))))
                .andReturn()
                .getResponse();
    }
}
