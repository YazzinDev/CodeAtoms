package dev.yazzin.backend.shared.presentation.browser;

import dev.yazzin.backend.shared.presentation.error.CompilationErrorResponseMapper;
import dev.yazzin.backend.shared.presentation.error.CompilationRequestValidation;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.NonNull;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** Dispatches the compiler worker's JSON requests to the compiler controllers and serializes their replies. */
@Controller
@ConditionalOnProperty(name = "compiler.browser.enabled", havingValue = "true")
public final class BrowserCompilerController {
    private final Map<String, BrowserCompilerOperation<?>> operationsByName;
    private final CompilationRequestValidation compilationRequestValidation;
    private final CompilationErrorResponseMapper compilationErrorResponseMapper;
    private final JsonMapper jsonMapper;

    /** Indexes the registered compiler operations by their worker protocol names. */
    public BrowserCompilerController(
            List<BrowserCompilerOperation<?>> browserCompilerOperations,
            CompilationRequestValidation compilationRequestValidation,
            CompilationErrorResponseMapper compilationErrorResponseMapper,
            @Qualifier("jacksonJsonMapper") JsonMapper jsonMapper) {
        this.operationsByName = browserCompilerOperations.stream()
                .collect(Collectors.toUnmodifiableMap(BrowserCompilerOperation::name, Function.identity()));
        this.compilationRequestValidation = compilationRequestValidation;
        this.compilationErrorResponseMapper = compilationErrorResponseMapper;
        this.jsonMapper = jsonMapper;
    }

    /** Runs one operation and returns its status and JSON body to the worker. */
    public Reply execute(@Nullable String operationName, String requestJson) {
        ResponseEntity<?> response = executeOperation(operationName, requestJson);
        return new Reply(response.getStatusCode().value(), jsonMapper.writeValueAsString(response.getBody()));
    }

    /** Dispatches a registered operation and maps request and compiler exceptions to responses. */
    private ResponseEntity<?> executeOperation(@Nullable String operationName, String requestJson) {
        BrowserCompilerOperation<?> operation = operationName == null ? null : operationsByName.get(operationName);
        if (operation == null) {
            return compilationErrorResponseMapper.invalidRequest();
        }

        try {
            return invokeController(operation, requestJson);
        } catch (JacksonException exception) {
            return compilationErrorResponseMapper.invalidRequest();
        } catch (Throwable compilerFailure) {
            return compilationErrorResponseMapper.toExceptionResponse(compilerFailure);
        }
    }

    /** Parses and validates a request before handing it to its controller. */
    private <T> ResponseEntity<?> invokeController(BrowserCompilerOperation<T> operation, String requestJson) {
        T request = jsonMapper.readValue(requestJson, operation.requestType());
        if (request == null) {
            return compilationErrorResponseMapper.invalidRequest();
        }

        ResponseEntity<@NonNull CompilationErrorResponse> validationError =
                compilationRequestValidation.validate(request);
        return validationError == null ? operation.controller().apply(request) : validationError;
    }

    /** Carries the status and serialized body across the JavaScript worker boundary. */
    public record Reply(int status, String body) {}
}
