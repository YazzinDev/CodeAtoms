package dev.yazzin.backend.nand2tetris.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.nand2tetris.application.exception.*;
import dev.yazzin.backend.nand2tetris.application.service.VmHackMappingValidationService;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.*;
import dev.yazzin.backend.nand2tetris.presentation.mapper.MappingValidationDtoMapper;
import dev.yazzin.backend.nand2tetris.presentation.response.MappingValidationResponse;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan.Filter;
import org.springframework.context.annotation.FilterType;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@WebMvcTest(
        controllers = VmHackMappingValidationController.class,
        includeFilters = @Filter(type = FilterType.ASSIGNABLE_TYPE, classes = MappingValidationDtoMapper.class))
@DisplayName("Single mapping validation HTTP contract")
class VmHackMappingValidationControllerTest {
    private static final String ENDPOINT = "/api/mappings/vm-hack/validate";
    private static final String VALID_REQUEST = """
            {"mapping":{"vm":"add","hack":["@0"]}}
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private VmHackMappingValidationService service;

    @Test
    @DisplayName("Returns failed cases with their initial, expected and actual RAM values")
    void returnsRamComparisons() throws Exception {
        // Arrange
        MappingCaseResult caseResult = new MappingCaseResult(
                "positive-operands",
                false,
                CpuExecutionResult.StopReason.COMPLETED,
                1,
                1,
                1,
                List.of(
                        new RamValueCheck(0, 258, 257, 258, false),
                        new RamValueCheck(256, 7, 10, 7, false),
                        new RamValueCheck(257, 3, null, 42, null)));
        when(service.validate(new VmHackMapping("add", List.of("@0"))))
                .thenReturn(new MappingValidationResult("add", false, List.of(caseResult)));

        // Act
        MockHttpServletResponse response = submit(VALID_REQUEST);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        MappingValidationResponse report =
                objectMapper.readValue(response.getContentAsString(), MappingValidationResponse.class);
        assertThat(report.vmPattern()).isEqualTo("add");
        assertThat(report.passed()).isFalse();
        JsonNode responseBody = objectMapper.readTree(response.getContentAsString());
        assertThat(responseBody.path("passed").isBoolean()).isTrue();
        assertThat(report.cases().getFirst().passed()).isFalse();
        assertThat(report.cases().getFirst().ramChecks().getFirst())
                .hasFieldOrPropertyWithValue("address", 0)
                .hasFieldOrPropertyWithValue("initialValue", 258)
                .hasFieldOrPropertyWithValue("expectedValue", 257)
                .hasFieldOrPropertyWithValue("actualValue", 258);
        assertThat(report.cases().getFirst().ramChecks()).anySatisfy(check -> {
            assertThat(check.address()).isEqualTo(257);
            assertThat(check.initialValue()).isEqualTo(3);
            assertThat(check.actualValue()).isEqualTo(42);
            assertThat(check.expectedValue()).isNull();
            assertThat(check.passed()).isNull();
        });
        assertThat(response.getContentAsString())
                .doesNotContain("initialRamValues")
                .contains("\"expectedValue\":null", "\"passed\":null");
        verify(service).validate(new VmHackMapping("add", List.of("@0")));
    }

    @Test
    @DisplayName("Returns the stored passing outcome at mapping, case and RAM levels")
    void returnsPassingOutcome() throws Exception {
        // Arrange
        MappingCaseResult caseResult = new MappingCaseResult(
                "positive-operands",
                true,
                CpuExecutionResult.StopReason.COMPLETED,
                1,
                1,
                1,
                List.of(new RamValueCheck(0, 258, 257, 257, true)));
        when(service.validate(new VmHackMapping("add", List.of("@0"))))
                .thenReturn(new MappingValidationResult("add", true, List.of(caseResult)));

        // Act
        MockHttpServletResponse response = submit(VALID_REQUEST);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        MappingValidationResponse report =
                objectMapper.readValue(response.getContentAsString(), MappingValidationResponse.class);
        assertThat(report.passed()).isTrue();
        assertThat(report.cases()).singleElement().satisfies(testCase -> {
            assertThat(testCase.passed()).isTrue();
            assertThat(testCase.ramChecks())
                    .singleElement()
                    .satisfies(check -> assertThat(check.passed()).isTrue());
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"mapping\":null}", "{\"mapping\":{\"vm\":\"add\",\"hack\":[]}}"})
    @DisplayName("Rejects missing mapping data before invoking validation")
    void rejectsMalformedRequests(String request) throws Exception {
        // Arrange
        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(400);
        verifyNoInteractions(service);
    }

    @Test
    @DisplayName("Invalid template syntax is a mapping diagnostic")
    void reportsInvalidMapping() throws Exception {
        // Arrange
        when(service.validate(any())).thenThrow(new InvalidVmHackMappingException("Invalid Hack template line: D=BAD"));

        // Act
        MockHttpServletResponse response = submit(VALID_REQUEST);

        // Assert
        assertThat(response.getStatus()).isEqualTo(422);
        assertThat(response.getContentAsString()).contains("INVALID_VM_HACK_MAPPING", "D=BAD");
    }

    @Test
    @DisplayName("Missing CPU tools cannot produce an approval")
    void reportsUnavailableCpu() throws Exception {
        // Arrange
        when(service.validate(any())).thenThrow(new CpuEmulatorUnavailableException("CPU tools are unavailable."));

        // Act
        MockHttpServletResponse response = submit(VALID_REQUEST);

        // Assert
        assertThat(response.getStatus()).isEqualTo(503);
        assertThat(response.getContentAsString())
                .contains("CPU_VALIDATION_UNAVAILABLE")
                .doesNotContain("\"passed\"");
    }

    @Test
    @DisplayName("Worker errors do not expose process details or report a failed mapping")
    void reportsExecutionError() throws Exception {
        // Arrange
        when(service.validate(any())).thenThrow(new CpuEmulatorExecutionException("private path", new Exception()));

        // Act
        MockHttpServletResponse response = submit(VALID_REQUEST);

        // Assert
        assertThat(response.getStatus()).isEqualTo(500);
        assertThat(response.getContentAsString())
                .contains("CPU_VALIDATION_ERROR")
                .doesNotContain("private path", "\"passed\"");
    }

    /** Sends raw JSON so the test exercises request validation and response serialization. */
    private MockHttpServletResponse submit(String request) throws Exception {
        return mockMvc.perform(
                        post(ENDPOINT).contentType(MediaType.APPLICATION_JSON).content(request))
                .andReturn()
                .getResponse();
    }
}
