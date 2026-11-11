package dev.yazzin.backend.shared.presentation.mapper;

import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticCategory;
import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import dev.yazzin.backend.shared.presentation.response.CompilationTraceResponse;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

/** Maps compilation outcomes from either compiler to the shared HTTP response. */
@Component
@RequiredArgsConstructor
public final class CompilationOutcomeResponseMapper {
    private final CompilationTraceDtoMapper compilationTraceDtoMapper;
    private final CompilationDiagnosticDtoMapper compilationDiagnosticDtoMapper;

    /** Returns a trace on success and an appropriate status for source errors. */
    public ResponseEntity<?> toApiResponse(CompilationOutcome outcome) {
        return switch (outcome) {
            case CompilationOutcome.Success success ->
                ResponseEntity.ok(new CompilationTraceResponse(
                        compilationTraceDtoMapper.toApiDto(success.trace()),
                        compilationDiagnosticDtoMapper.toApiDto(success.warnings())));
            case CompilationOutcome.Failure failure -> toFailureApiResponse(failure);
        };
    }

    /** Maps syntax errors to bad requests and semantic errors to unprocessable content. */
    private ResponseEntity<CompilationErrorResponse> toFailureApiResponse(CompilationOutcome.Failure failure) {
        boolean syntaxFailure = failure.diagnostics().stream()
                .anyMatch(diagnostic -> diagnostic.category() == DiagnosticCategory.SYNTAX);
        HttpStatus status = syntaxFailure ? HttpStatus.BAD_REQUEST : HttpStatus.UNPROCESSABLE_CONTENT;
        List<CompilationDiagnosticDto> diagnostics =
                compilationDiagnosticDtoMapper.toDiagnosticApiDtos(failure.diagnostics());
        return ResponseEntity.status(status).body(new CompilationErrorResponse(diagnostics));
    }
}
