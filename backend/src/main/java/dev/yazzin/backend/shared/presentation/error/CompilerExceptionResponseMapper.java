package dev.yazzin.backend.shared.presentation.error;

import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import org.jspecify.annotations.NonNull;
import org.jspecify.annotations.Nullable;
import org.springframework.http.ResponseEntity;

/** Supplies the error responses for exceptions owned by one compiler. */
public interface CompilerExceptionResponseMapper {
    /** Returns the response for a recognized exception or null for an unrecognized exception. */
    @Nullable
    ResponseEntity<@NonNull CompilationErrorResponse> toExceptionResponse(Throwable exception);
}
