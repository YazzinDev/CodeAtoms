package dev.yazzin.backend.nand2tetris.presentation.error;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.VmLinkException;
import dev.yazzin.backend.nand2tetris.presentation.controller.CompilationController;
import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import java.util.Comparator;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NonNull;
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

/** Keeps transport errors readable and technical exception details out of compilation responses. */
@Slf4j
@RestControllerAdvice(assignableTypes = CompilationController.class)
public class CompilationExceptionHandler extends ResponseEntityExceptionHandler {
    /** Reports invalid request fields before the application use case can be called. */
    @Override
    protected ResponseEntity<@NonNull Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<CompilationDiagnosticDto> diagnostics = exception.getBindingResult().getFieldErrors().stream()
                .sorted(Comparator.comparing(FieldError::getField))
                .map(error -> unlocatedDiagnostic("INVALID_REQUEST", error.getDefaultMessage()))
                .toList();
        return new ResponseEntity<>(new CompilationErrorResponse(diagnostics), headers, status);
    }

    /** Uses a stable message because JSON parser exceptions can contain implementation details. */
    @Override
    protected ResponseEntity<@NonNull Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return new ResponseEntity<>(
                errorResponse("INVALID_REQUEST", "Request body must be valid compilation JSON."), headers, status);
    }

    /** Reports invalid VM targets as program errors without returning a partial trace. */
    @ExceptionHandler(VmLinkException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleVmLink(VmLinkException exception) {
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(errorResponse("INVALID_VM_PROGRAM", exception.getMessage()));
    }

    /** Reports assembly limits as program errors without returning a shorter successful trace. */
    @ExceptionHandler(HackAssemblyException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleHackAssembly(HackAssemblyException exception) {
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(errorResponse("INVALID_HACK_PROGRAM", exception.getMessage()));
    }

    /**
     * Logs the cause server-side while preventing partial traces or exception details in the
     * response.
     */
    @ExceptionHandler(Exception.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleUnexpected(Exception exception) {
        log.error("Compilation request failed", exception);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorResponse("INTERNAL_ERROR", "Compilation failed unexpectedly."));
    }

    /** Gives transport failures the same diagnostic envelope as compiler failures. */
    private CompilationErrorResponse errorResponse(String code, String message) {
        return new CompilationErrorResponse(List.of(unlocatedDiagnostic(code, message)));
    }

    /** Request and service failures have no compiler phase or source location to report. */
    private CompilationDiagnosticDto unlocatedDiagnostic(String code, String message) {
        return new CompilationDiagnosticDto(code, null, message, null, null, null, null);
    }
}
