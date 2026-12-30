package dev.yazzin.backend.nand2tetris.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.VmHackMappingDto;
import dev.yazzin.backend.nand2tetris.presentation.request.CompilationRequest;
import dev.yazzin.backend.shared.presentation.dto.compiler.source.CompilationSourceDto;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Exercises mapping completeness through the configured HTTP compilation pipeline. */
@SpringBootTest
@AutoConfigureMockMvc
class IncompleteMappingIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @DisplayName("An empty mapping set returns a VM trace with a warning")
    void returnsVmTraceWithoutMappings() throws Exception {
        // Arrange
        List<VmHackMappingDto> mappings = List.of();

        // Act
        MockHttpServletResponse response = compile(mappings);

        // Assert
        JsonNode body = objectMapper.readTree(response.getContentAsString());
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(body.path("warnings").get(0).path("code").asString()).isEqualTo("INCOMPLETE_VM_HACK_MAPPINGS");
        assertThat(body.path("trace")
                        .path("representations")
                        .valueStream()
                        .map(representation ->
                                representation.path("displayName").asString())
                        .toList())
                .contains("VM")
                .doesNotContain("Hack", "Binary");
    }

    @Test
    @DisplayName("A complete submitted mapping set produces Hack and binary representations")
    void compilesWithCompleteMappings() throws Exception {
        // Arrange
        List<VmHackMappingDto> mappings = syntheticCompleteMappings();

        // Act
        MockHttpServletResponse response = compile(mappings);

        // Assert
        JsonNode body = objectMapper.readTree(response.getContentAsString());
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(body.path("trace")
                        .path("representations")
                        .valueStream()
                        .map(representation ->
                                representation.path("displayName").asString())
                        .toList())
                .contains("Hack", "Binary");
        assertThat(body.path("warnings").isEmpty()).isTrue();
    }

    @Test
    @DisplayName("Incomplete mappings return a VM trace with a warning")
    void returnsVmTraceForPartialMappings() throws Exception {
        // Arrange
        List<VmHackMappingDto> mappings = List.of(new VmHackMappingDto("add", List.of("@0")));

        // Act
        MockHttpServletResponse response = compile(mappings);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        JsonNode body = objectMapper.readTree(response.getContentAsString());
        List<String> stages = body.path("trace")
                .path("representations")
                .valueStream()
                .map(representation -> representation.path("displayName").asString())
                .toList();
        assertThat(stages).contains("Jack", "AST", "VM").doesNotContain("Hack", "Binary");
        assertThat(body.path("warnings").get(0).path("code").asString()).isEqualTo("INCOMPLETE_VM_HACK_MAPPINGS");
    }

    @Test
    @DisplayName("Duplicate submitted mappings return an actionable diagnostic")
    void rejectsDuplicateMappings() throws Exception {
        // Arrange
        VmHackMappingDto mapping = new VmHackMappingDto("add", List.of("@0"));

        // Act
        MockHttpServletResponse response = compile(List.of(mapping, mapping));

        // Assert
        assertThat(response.getStatus()).isEqualTo(422);
        assertThat(objectMapper
                        .readTree(response.getContentAsString())
                        .path("diagnostics")
                        .get(0)
                        .path("code")
                        .asString())
                .isEqualTo("INVALID_VM_HACK_MAPPING");
    }

    @Test
    @DisplayName("Invalid mapping syntax is reported before an incomplete trace is returned")
    void rejectsInvalidMappingSyntax() throws Exception {
        // Arrange
        List<VmHackMappingDto> mappings = List.of(new VmHackMappingDto("add", List.of("D=Q")));

        // Act
        MockHttpServletResponse response = compile(mappings);

        // Assert
        JsonNode body = objectMapper.readTree(response.getContentAsString());
        assertThat(response.getStatus()).isEqualTo(422);
        assertThat(body.path("diagnostics").get(0).path("code").asString()).isEqualTo("INVALID_VM_HACK_MAPPING");
        assertThat(body.path("diagnostics").get(0).path("message").asString()).contains("D=Q");
    }

    @Test
    @DisplayName("An out-of-range address after operand substitution returns a mapping diagnostic")
    void rejectsInvalidExpandedAddress() throws Exception {
        // Arrange
        String sourceCode = "class Example { function int run() { return 32767; } }";
        List<VmHackMappingDto> mappings = syntheticCompleteMappings().stream()
                .map(mapping -> mapping.vm().equals("push constant {value}")
                        ? new VmHackMappingDto(mapping.vm(), List.of("@{value}0"))
                        : mapping)
                .toList();

        // Act
        MockHttpServletResponse response = compile(sourceCode, mappings);

        // Assert
        JsonNode body = objectMapper.readTree(response.getContentAsString());
        assertThat(response.getStatus()).isEqualTo(422);
        assertThat(body.path("diagnostics").valueStream().toList())
                .singleElement()
                .satisfies(diagnostic -> {
                    assertThat(diagnostic.path("code").asString()).isEqualTo("INVALID_VM_HACK_MAPPING");
                    assertThat(diagnostic.path("message").asString()).contains("327670");
                });
    }

    /** Compiles a minimal program with the mapping definitions supplied by the test. */
    private MockHttpServletResponse compile(List<VmHackMappingDto> mappings) throws Exception {
        return compile("class Example { function void run() { return; } }", mappings);
    }

    /** Sends the JACK source and mapping definitions through the configured HTTP endpoint. */
    private MockHttpServletResponse compile(String sourceCode, List<VmHackMappingDto> mappings) throws Exception {
        CompilationRequest request = new CompilationRequest(
                List.of(new CompilationSourceDto("Example.jack", sourceCode)), List.of(), mappings);
        return mockMvc.perform(post("/api/compilations/jack")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andReturn()
                .getResponse();
    }

    /** Supplies syntactically valid placeholder instructions without distributing mapping solutions. */
    private List<VmHackMappingDto> syntheticCompleteMappings() {
        return List.of(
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
                        "add",
                        "sub",
                        "and",
                        "or",
                        "neg",
                        "not",
                        "eq",
                        "lt",
                        "gt",
                        "label {label}",
                        "goto {label}",
                        "if-goto {label}",
                        "function {name} {count}",
                        "call {name} {count}",
                        "return")
                .stream()
                .map(pattern -> new VmHackMappingDto(pattern, List.of("@0")))
                .toList();
    }
}
