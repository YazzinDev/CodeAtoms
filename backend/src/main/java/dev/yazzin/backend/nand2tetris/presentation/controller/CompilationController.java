package dev.yazzin.backend.nand2tetris.presentation.controller;

import dev.yazzin.backend.nand2tetris.application.model.CompilationOutcome;
import dev.yazzin.backend.nand2tetris.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.nand2tetris.application.model.CompilationOutcome.Success;
import dev.yazzin.backend.nand2tetris.application.service.CompilationService;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationPhase;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.presentation.mapper.CompilationDiagnosticDtoMapper;
import dev.yazzin.backend.nand2tetris.presentation.request.CompilationRequest;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import dev.yazzin.backend.shared.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import dev.yazzin.backend.shared.presentation.response.CompilationTraceResponse;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Owns the HTTP contract while delegating the compilation use case to Application. */
@RestController
@Tag(name = "Compilation")
@RequestMapping("/api/compilations")
@RequiredArgsConstructor
public class CompilationController {
    private final CompilationService compilationService;
    private final CompilationTraceDtoMapper traceMapper;
    private final CompilationDiagnosticDtoMapper diagnosticMapper;

    /** Preserves document order and text so diagnostics refer to the submitted sources. */
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @ApiResponse(
            responseCode = "200",
            description = "Compilation trace and warnings",
            content =
                    @Content(
                            schema = @Schema(implementation = CompilationTraceResponse.class),
                            examples = @ExampleObject(name = "Empty class", value = CompilationExamples.SUCCESS)))
    @ApiResponse(
            responseCode = "400",
            description = "Malformed JSON, missing or invalid request fields, or Jack lexical/syntax errors"
                    + " (e.g. an invalid token or a missing closing brace).",
            content =
                    @Content(
                            schema = @Schema(implementation = CompilationErrorResponse.class),
                            examples = @ExampleObject(name = "Syntax error", value = CompilationExamples.SYNTAX_ERROR)))
    @ApiResponse(
            responseCode = "422",
            description = "Valid request and syntactically valid Jack source, but semantic errors prevent compilation"
                    + " (e.g. use of an undeclared variable).",
            content =
                    @Content(
                            schema = @Schema(implementation = CompilationErrorResponse.class),
                            examples =
                                    @ExampleObject(
                                            name = "Semantic error",
                                            value = CompilationExamples.SEMANTIC_ERROR)))
    @ApiResponse(
            responseCode = "500",
            description = "Unexpected compilation failure",
            content =
                    @Content(
                            schema = @Schema(implementation = CompilationErrorResponse.class),
                            examples =
                                    @ExampleObject(
                                            name = "Unexpected failure",
                                            value = CompilationExamples.INTERNAL_ERROR)))
    public ResponseEntity<?> compile(@Valid @RequestBody CompilationRequest request) {
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        Set<OptimizationRule> enabledOptimizationRules = request.enabledOptimizationRules().stream()
                .map(rule -> OptimizationRule.valueOf(rule.name()))
                .collect(Collectors.toUnmodifiableSet());
        CompilationOutcome outcome = compilationService.compile(sources, List.of(), enabledOptimizationRules);
        return switch (outcome) {
            case Success success ->
                ResponseEntity.ok(new CompilationTraceResponse(
                        traceMapper.toDto(success.trace()), diagnosticMapper.toApiDto(success.warnings())));
            case Failure failure -> compilationFailure(failure);
        };
    }

    /** Distinguishes syntax from semantic failures while keeping status codes out of Application. */
    private ResponseEntity<@NonNull CompilationErrorResponse> compilationFailure(Failure failure) {
        boolean syntaxFailure = failure.diagnostics().stream()
                .anyMatch(diagnostic -> diagnostic.phase() != CompilationPhase.SEMANTIC_ANALYSIS);
        HttpStatus status = syntaxFailure ? HttpStatus.BAD_REQUEST : HttpStatus.UNPROCESSABLE_CONTENT;
        List<CompilationDiagnosticDto> diagnostics = diagnosticMapper.toDiagnosticApiDtos(failure.diagnostics());
        return ResponseEntity.status(status).body(new CompilationErrorResponse(diagnostics));
    }
}
