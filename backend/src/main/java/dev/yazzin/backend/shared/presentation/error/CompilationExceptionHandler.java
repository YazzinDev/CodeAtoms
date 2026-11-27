package dev.yazzin.backend.shared.presentation.error;

import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NonNull;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Returns common request and unexpected errors for compilation endpoints. */
@Slf4j
@RequiredArgsConstructor
@Order(Ordered.LOWEST_PRECEDENCE)
@RestControllerAdvice
public class CompilationExceptionHandler extends ResponseEntityExceptionHandler {
    private final CompilationErrorResponseMapper compilationErrorResponseMapper;

    /** Reports invalid request fields before compilation. */
    @Override
    protected ResponseEntity<@NonNull Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ResponseEntity<@NonNull CompilationErrorResponse> response =
                compilationErrorResponseMapper.invalidFields(exception.getBindingResult());
        return new ResponseEntity<>(response.getBody(), headers, response.getStatusCode());
    }

    /** Keeps JSON parser details out of the API response. */
    @Override
    protected ResponseEntity<@NonNull Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException exception, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ResponseEntity<@NonNull CompilationErrorResponse> response = compilationErrorResponseMapper.invalidRequest();
        return new ResponseEntity<>(response.getBody(), headers, response.getStatusCode());
    }

    /** Keeps unexpected exception details in the server log. */
    @ExceptionHandler(Exception.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleUnexpected(Exception exception) {
        log.error("Compilation request failed", exception);
        return compilationErrorResponseMapper.internalError();
    }
}
