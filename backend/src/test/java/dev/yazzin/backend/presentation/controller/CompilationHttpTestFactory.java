package dev.yazzin.backend.presentation.controller;

import dev.yazzin.backend.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationPhase;
import dev.yazzin.backend.domain.model.compiler.diagnostic.DiagnosticCode;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.presentation.dto.compiler.source.CompilationSourceDto;
import dev.yazzin.backend.presentation.request.CompilationRequest;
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
        return new CompilationRequest(List.of(
                new CompilationSourceDto(
                        JackSourceTestFactory.SOURCE_FILE_NAME, "\r\n" + JackSourceTestFactory.assignment() + "\r\n"),
                new CompilationSourceDto("Helper.jack", "class Helper { function int value() { return 7; } }\n")));
    }

    /** Omits the required text to exercise request validation before Application is called. */
    static CompilationRequest requestWithoutSource() {
        return new CompilationRequest(List.of(
                new CompilationSourceDto(JackSourceTestFactory.SOURCE_FILE_NAME, JackSourceTestFactory.assignment()),
                new CompilationSourceDto("Helper.jack", null)));
    }

    /** Uses a blank diagnostic name while keeping the source valid to isolate field validation. */
    static CompilationRequest requestWithBlankName() {
        return new CompilationRequest(List.of(new CompilationSourceDto(" \t", JackSourceTestFactory.assignment())));
    }

    /** Empty source is a parser input, not a missing HTTP field. */
    static CompilationRequest emptySourceRequest() {
        return new CompilationRequest(List.of(new CompilationSourceDto(JackSourceTestFactory.SOURCE_FILE_NAME, "")));
    }

    /** A single invalid token gives the mapped diagnostic an independently known source location. */
    static CompilationRequest lexicalErrorRequest() {
        return new CompilationRequest(
                List.of(new CompilationSourceDto(LEXICAL_ERROR_FILE, "class Main {\r\n  @\r\n}")));
    }

    /** Supplies a controlled lexical failure so the web test checks transport rather than parsing. */
    static Failure lexicalFailure() {
        return new Failure(List.of(new CompilationDiagnostic(
                DiagnosticCode.LEXICAL_ERROR,
                CompilationPhase.LEXING,
                "token recognition error at: '@'",
                LEXICAL_ERROR_FILE,
                Optional.of(new SourceSpan(16, 16)),
                2,
                3)));
    }

    /**
     * An invalid class-level return gives the parser diagnostic a token longer than one character.
     */
    static CompilationRequest syntaxErrorRequest() {
        return new CompilationRequest(
                List.of(new CompilationSourceDto(SYNTAX_ERROR_FILE, "class Main {\r\n  return\r\n}")));
    }

    /** Distinct range bounds and coordinates expose swapped fields in the real mapper. */
    static Failure syntaxFailure() {
        return new Failure(List.of(new CompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "Expected a subroutine declaration",
                SYNTAX_ERROR_FILE,
                Optional.of(new SourceSpan(16, 21)),
                2,
                3)));
    }

    /** EOF on empty input has a readable position but no character that could be highlighted. */
    static Failure emptySourceFailure() {
        return new Failure(List.of(new CompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "Expected a class declaration",
                JackSourceTestFactory.SOURCE_FILE_NAME,
                Optional.empty(),
                1,
                1)));
    }
}
