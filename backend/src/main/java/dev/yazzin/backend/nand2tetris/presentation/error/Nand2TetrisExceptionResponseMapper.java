package dev.yazzin.backend.nand2tetris.presentation.error;

import static dev.yazzin.backend.shared.presentation.error.CompilationErrorResponseMapper.unlocatedError;

import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorExecutionException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.VmLinkException;
import dev.yazzin.backend.shared.presentation.error.CompilerExceptionResponseMapper;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import org.jspecify.annotations.NonNull;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

/** Maps Nand2Tetris translation and CPU execution exceptions to compiler responses. */
@Component
public final class Nand2TetrisExceptionResponseMapper implements CompilerExceptionResponseMapper {
    /** Returns the diagnostic for a known Nand2Tetris exception or null for another failure. */
    @Override
    public @Nullable ResponseEntity<@NonNull CompilationErrorResponse> toExceptionResponse(Throwable exception) {
        return switch (exception) {
            case CpuEmulatorExecutionException ignored ->
                unlocatedError(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "CPU_VALIDATION_ERROR",
                        "CPU validation could not complete. Please retry.");
            case InvalidVmHackMappingException mappingException ->
                unlocatedError(
                        HttpStatus.UNPROCESSABLE_CONTENT, "INVALID_VM_HACK_MAPPING", mappingException.getMessage());
            case VmLinkException linkException ->
                unlocatedError(HttpStatus.UNPROCESSABLE_CONTENT, "INVALID_VM_PROGRAM", linkException.getMessage());
            case HackAssemblyException assemblyException ->
                unlocatedError(
                        HttpStatus.UNPROCESSABLE_CONTENT, "INVALID_HACK_PROGRAM", assemblyException.getMessage());
            default -> null;
        };
    }
}
