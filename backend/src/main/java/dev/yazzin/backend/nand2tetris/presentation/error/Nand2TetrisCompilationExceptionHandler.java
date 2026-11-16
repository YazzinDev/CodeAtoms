package dev.yazzin.backend.nand2tetris.presentation.error;

import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorExecutionException;
import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorUnavailableException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.VmLinkException;
import dev.yazzin.backend.nand2tetris.presentation.controller.CompilationController;
import dev.yazzin.backend.nand2tetris.presentation.controller.VmHackMappingValidationController;
import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import java.util.List;
import org.jspecify.annotations.NonNull;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Returns Nand2Tetris translation and CPU validation errors using the API's diagnostics response. */
@Order(Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice(assignableTypes = {CompilationController.class, VmHackMappingValidationController.class})
public class Nand2TetrisCompilationExceptionHandler {
    /** Returns HTTP 503 when the CPU tools or worker JAR are unavailable. */
    @ExceptionHandler(CpuEmulatorUnavailableException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleCpuUnavailable(CpuEmulatorUnavailableException exception) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(errorResponse("CPU_VALIDATION_UNAVAILABLE", exception.getMessage()));
    }

    /** Returns HTTP 500 for a failed CPU execution without exposing internal error details. */
    @ExceptionHandler(CpuEmulatorExecutionException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleCpuExecution(CpuEmulatorExecutionException exception) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(errorResponse("CPU_VALIDATION_ERROR", "CPU validation could not complete. Please retry."));
    }

    /** Reports malformed user mappings without exposing internal failures. */
    @ExceptionHandler(InvalidVmHackMappingException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleInvalidMapping(InvalidVmHackMappingException exception) {
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(errorResponse("INVALID_VM_HACK_MAPPING", exception.getMessage()));
    }
    /** Reports invalid VM targets without returning a partial trace. */
    @ExceptionHandler(VmLinkException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleVmLink(VmLinkException exception) {
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(errorResponse("INVALID_VM_PROGRAM", exception.getMessage()));
    }

    /** Reports invalid Hack programs without returning a partial trace. */
    @ExceptionHandler(HackAssemblyException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleHackAssembly(HackAssemblyException exception) {
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_CONTENT)
                .body(errorResponse("INVALID_HACK_PROGRAM", exception.getMessage()));
    }

    /** Omits source details for errors that are not tied to one source token. */
    private CompilationErrorResponse errorResponse(String code, String message) {
        return new CompilationErrorResponse(
                List.of(new CompilationDiagnosticDto(code, null, message, null, null, null, null)));
    }
}
