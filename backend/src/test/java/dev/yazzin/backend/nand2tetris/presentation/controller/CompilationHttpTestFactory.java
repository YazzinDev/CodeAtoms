package dev.yazzin.backend.nand2tetris.presentation.controller;

import dev.yazzin.backend.nand2tetris.presentation.request.CompilationRequest;
import dev.yazzin.backend.shared.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticCategory;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticLocation;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.presentation.dto.compiler.source.CompilationSourceDto;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.List;
import java.util.Optional;

/** Controlled HTTP inputs and application failures, independent of actual compilation. */
final class CompilationHttpTestFactory {
    private static final String LEXICAL_ERROR_FILE = "Lexical.jack";
    private static final String SYNTAX_ERROR_FILE = "Syntax.jack";

    private CompilationHttpTestFactory() {}

    /** Two distinct documents expose dropped files, reordered input and source normalization. */
    static CompilationRequest validRequest() {
        return new CompilationRequest(
                List.of(
                        new CompilationSourceDto(
                                JackSourceTestFactory.SOURCE_FILE_NAME,
                                "\r\n" + JackSourceTestFactory.assignment() + "\r\n"),
                        new CompilationSourceDto(
                                "Helper.jack", "class Helper { function int value() { return 7; } }\n")),
                null,
                null);
    }

    /** Empty source is a parser input, not a missing HTTP field. */
    static CompilationRequest emptySourceRequest() {
        return new CompilationRequest(
                List.of(new CompilationSourceDto(JackSourceTestFactory.SOURCE_FILE_NAME, "")), null, null);
    }

    /** A single invalid token gives the mapped diagnostic an independently known source location. */
    static CompilationRequest lexicalErrorRequest() {
        return new CompilationRequest(
                List.of(new CompilationSourceDto(LEXICAL_ERROR_FILE, "class Main {\r\n  @\r\n}")), null, null);
    }

    /** Supplies a controlled lexical failure so the web test checks transport rather than parsing. */
    static Failure lexicalFailure() {
        return new Failure(List.of(new CompilerDiagnostic(
                "LEXICAL_ERROR",
                DiagnosticCategory.SYNTAX,
                Optional.of("LEXING"),
                "token recognition error at: '@'",
                Optional.of(new DiagnosticLocation(
                        LEXICAL_ERROR_FILE,
                        Optional.of(new SourceSpan(16, 16)),
                        Optional.of(new SourcePosition(2, 3)))))));
    }

    /**
     * An invalid class-level return gives the parser diagnostic a token longer than one character.
     */
    static CompilationRequest syntaxErrorRequest() {
        return new CompilationRequest(
                List.of(new CompilationSourceDto(SYNTAX_ERROR_FILE, "class Main {\r\n  return\r\n}")), null, null);
    }

    /** Distinct range bounds and coordinates expose swapped fields in the real mapper. */
    static Failure syntaxFailure() {
        return new Failure(List.of(new CompilerDiagnostic(
                "SYNTAX_ERROR",
                DiagnosticCategory.SYNTAX,
                Optional.of("PARSING"),
                "Expected a subroutine declaration",
                Optional.of(new DiagnosticLocation(
                        SYNTAX_ERROR_FILE,
                        Optional.of(new SourceSpan(16, 21)),
                        Optional.of(new SourcePosition(2, 3)))))));
    }

    /** EOF on empty input has a readable position but no character that could be highlighted. */
    static Failure emptySourceFailure() {
        return new Failure(List.of(new CompilerDiagnostic(
                "SYNTAX_ERROR",
                DiagnosticCategory.SYNTAX,
                Optional.of("PARSING"),
                "Expected a class declaration",
                Optional.of(new DiagnosticLocation(
                        JackSourceTestFactory.SOURCE_FILE_NAME,
                        Optional.empty(),
                        Optional.of(new SourcePosition(1, 1)))))));
    }
}
