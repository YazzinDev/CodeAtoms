package dev.yazzin.backend.nand2tetris.presentation.error;

import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorExecutionException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.VmLinkException;
import dev.yazzin.backend.nand2tetris.presentation.controller.CompilationController;
import dev.yazzin.backend.nand2tetris.presentation.controller.VmHackMappingValidationController;
import dev.yazzin.backend.shared.presentation.error.CompilationErrorResponseMapper;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Routes Nand2Tetris MVC exceptions to the compiler error response mapper. */
@RequiredArgsConstructor
@Order(Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice(assignableTypes = {CompilationController.class, VmHackMappingValidationController.class})
public class Nand2TetrisCompilationExceptionHandler {
    private final CompilationErrorResponseMapper compilationErrorResponseMapper;

    /** Returns HTTP 500 for a failed CPU execution without exposing internal error details. */
    @ExceptionHandler(CpuEmulatorExecutionException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleCpuExecution(CpuEmulatorExecutionException exception) {
        return compilationErrorResponseMapper.toExceptionResponse(exception);
    }

    /** Reports malformed user mappings without exposing internal failures. */
    @ExceptionHandler(InvalidVmHackMappingException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleInvalidMapping(InvalidVmHackMappingException exception) {
        return compilationErrorResponseMapper.toExceptionResponse(exception);
    }

    /** Reports invalid VM targets without returning a partial trace. */
    @ExceptionHandler(VmLinkException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleVmLink(VmLinkException exception) {
        return compilationErrorResponseMapper.toExceptionResponse(exception);
    }

    /** Reports invalid Hack programs without returning a partial trace. */
    @ExceptionHandler(HackAssemblyException.class)
    ResponseEntity<@NonNull CompilationErrorResponse> handleHackAssembly(HackAssemblyException exception) {
        return compilationErrorResponseMapper.toExceptionResponse(exception);
    }
}
