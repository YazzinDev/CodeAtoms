package dev.yazzin.backend.shared.presentation.error;

import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import java.util.Comparator;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NonNull;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Returns common request and unexpected errors for compilation endpoints. */
@Slf4j
@Order(Ordered.LOWEST_PRECEDENCE)
@RestControllerAdvice
public class CompilationExceptionHandler extends ResponseEntityExceptionHandler {
    /** Reports invalid request fields before compilation. */
    @Override
    protected ResponseEntity<@NonNull Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<CompilationDiagnosticDto> diagnostics = exception.getBindingResult().getFieldErrors().stream()
                .sorted(Comparator.comparing(FieldError::getField))
                .map(error -> unlocatedDiagnostic("INVALID_REQUEST", error.getDefaultMessage()))
                .toList();
        return new ResponseEntity<>(new CompilationErrorResponse(diagnostics), headers, status);
    }

    /** Keeps JSON parser details out of the API response. */
    @Override
    protected ResponseEntity<@NonNull Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return new ResponseEntity<>(
                errorResponse("INVALID_REQUEST", "Request body must be valid compilation JSON."), headers, status);
    }

    /** Keeps unexpected exception details in the server log. */
    @ExceptionHandler(Exception.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleUnexpected(Exception exception) {
        log.error("Compilation request failed", exception);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorResponse("INTERNAL_ERROR", "Compilation failed unexpectedly."));
    }

    /** Uses the diagnostic envelope for errors without source positions. */
    private CompilationErrorResponse errorResponse(String code, String message) {
        return new CompilationErrorResponse(List.of(unlocatedDiagnostic(code, message)));
    }

    /** Omits source details for request and unexpected failures. */
    private CompilationDiagnosticDto unlocatedDiagnostic(String code, String message) {
        return new CompilationDiagnosticDto(code, null, message, null, null, null, null);
    }
}
