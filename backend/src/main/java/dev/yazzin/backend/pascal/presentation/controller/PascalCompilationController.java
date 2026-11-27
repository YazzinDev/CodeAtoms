package dev.yazzin.backend.pascal.presentation.controller;

import dev.yazzin.backend.pascal.application.service.PascalCompilationService;
import dev.yazzin.backend.pascal.presentation.request.PascalCompilationRequest;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.presentation.browser.BrowserCompilerOperation;
import dev.yazzin.backend.shared.presentation.mapper.CompilationOutcomeResponseMapper;
import dev.yazzin.backend.shared.presentation.response.CompilationErrorResponse;
import dev.yazzin.backend.shared.presentation.response.CompilationTraceResponse;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Accepts one Pascal program and returns its compilation trace or diagnostics. */
@RestController
@Tag(name = "Pascal compilation")
@RequestMapping("/api/compilations/pascal")
@RequiredArgsConstructor
public class PascalCompilationController {
    private final PascalCompilationService pascalCompilationService;
    private final CompilationOutcomeResponseMapper compilationOutcomeResponseMapper;

    /** Compiles the submitted source without interpreting its name as a file path. */
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @ApiResponse(
            responseCode = "200",
            description = "Pascal compilation trace",
            content = @Content(schema = @Schema(implementation = CompilationTraceResponse.class)))
    @ApiResponse(
            responseCode = "400",
            description = "Invalid request or Pascal syntax",
            content = @Content(schema = @Schema(implementation = CompilationErrorResponse.class)))
    @ApiResponse(
            responseCode = "422",
            description = "Pascal semantic errors",
            content = @Content(schema = @Schema(implementation = CompilationErrorResponse.class)))
    @ApiResponse(
            responseCode = "500",
            description = "Unexpected compilation failure",
            content = @Content(schema = @Schema(implementation = CompilationErrorResponse.class)))
    public ResponseEntity<?> compile(@Valid @RequestBody PascalCompilationRequest request) {
        SourceDocument sourceDocument = new SourceDocument(
                request.source().sourceFileName(), request.source().sourceCode());
        CompilationOutcome outcome = pascalCompilationService.compile(sourceDocument);
        return compilationOutcomeResponseMapper.toApiResponse(outcome);
    }

    /** Registers Pascal compilation for the browser worker. */
    @Bean
    BrowserCompilerOperation<?> pascalCompilationOperation() {
        return new BrowserCompilerOperation<>("compilePascal", PascalCompilationRequest.class, this::compile);
    }
}
