package dev.yazzin.backend.shared.presentation.error;

import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import java.util.Comparator;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;

/** Maps request and execution failures to the compiler response used by MVC and the worker. */
@Component
@RequiredArgsConstructor
public final class CompilationErrorResponseMapper {
    private static final String INVALID_REQUEST = "INVALID_REQUEST";

    private final List<CompilerExceptionResponseMapper> compilerExceptionResponseMappers;

    /** Returns a bad request response with field messages in field-path order. */
    public ResponseEntity<@NonNull CompilationErrorResponse> invalidFields(BindingResult bindingResult) {
        List<CompilationDiagnosticDto> diagnostics = bindingResult.getFieldErrors().stream()
                .sorted(Comparator.comparing(FieldError::getField))
                .map(error -> unlocatedDiagnostic(INVALID_REQUEST, error.getDefaultMessage()))
                .toList();
        return ResponseEntity.badRequest().body(new CompilationErrorResponse(diagnostics));
    }

    /** Reports a body the transport cannot read as a compilation request. */
    public ResponseEntity<@NonNull CompilationErrorResponse> invalidRequest() {
        return unlocatedError(HttpStatus.BAD_REQUEST, INVALID_REQUEST, "Request body must be valid compilation JSON.");
    }

    /** Uses the compiler-specific mapping when one exists and a safe response otherwise. */
    public ResponseEntity<@NonNull CompilationErrorResponse> toExceptionResponse(Throwable exception) {
        for (CompilerExceptionResponseMapper compilerExceptionResponseMapper : compilerExceptionResponseMappers) {
            ResponseEntity<@NonNull CompilationErrorResponse> response =
                    compilerExceptionResponseMapper.toExceptionResponse(exception);
            if (response != null) {
                return response;
            }
        }
        return internalError();
    }

    /** Keeps unexpected execution details out of compiler responses. */
    public ResponseEntity<@NonNull CompilationErrorResponse> internalError() {
        return unlocatedError(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Compilation failed unexpectedly.");
    }

    /** Builds an error response for a failure without a source position. */
    public static ResponseEntity<@NonNull CompilationErrorResponse> unlocatedError(
            HttpStatus status, String code, String message) {
        return ResponseEntity.status(status)
                .body(new CompilationErrorResponse(List.of(unlocatedDiagnostic(code, message))));
    }

    /** Creates a diagnostic with only a code and message. */
    private static CompilationDiagnosticDto unlocatedDiagnostic(String code, String message) {
        return new CompilationDiagnosticDto(code, null, message, null, null, null, null);
    }
}
