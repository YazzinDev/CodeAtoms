package dev.yazzin.backend.assertions;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticLocation;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.Arrays;
import java.util.List;
import org.assertj.core.api.AbstractAssert;
import tools.jackson.databind.JsonNode;

/** Checks the compilation HTTP envelope and its trace or diagnostic payload. */
public final class CompilationResponseJsonAssert extends AbstractAssert<CompilationResponseJsonAssert, JsonNode> {
    private CompilationResponseJsonAssert(JsonNode response) {
        super(response, CompilationResponseJsonAssert.class);
    }

    /** Starts assertions on the complete parsed HTTP response, including its envelope. */
    public static CompilationResponseJsonAssert assertThatCompilationResponse(JsonNode response) {
        return new CompilationResponseJsonAssert(response);
    }

    /**
     * Compares the response trace and checks that it has no warnings.
     */
    public CompilationResponseJsonAssert containsTraceWithoutWarnings(JsonNode expectedTrace) {
        isNotNull();
        assertThat(actual.propertyNames()).containsExactly("trace", "warnings");
        assertThat(actual.required("trace")).isEqualTo(expectedTrace);
        assertThat(actual.required("warnings").isEmpty()).isTrue();
        return this;
    }

    /** Checks the ordered diagnostic codes and rules out a partial success trace on an error. */
    public CompilationResponseJsonAssert hasOnlyDiagnosticCodes(String... expectedCodes) {
        isNotNull();
        assertThat(actual.propertyNames()).containsExactly("diagnostics");
        List<String> codes = actual.required("diagnostics")
                .valueStream()
                .map(diagnostic -> diagnostic.required("code").asString())
                .toList();
        assertThat(codes).containsExactly(expectedCodes);
        return this;
    }

    /**
     * Checks document order and file-local coordinates against independently specified diagnostics.
     */
    public CompilationResponseJsonAssert containsOnlySourceDiagnostics(JackCompilationDiagnostic... expected) {
        hasOnlyDiagnosticCodes(Arrays.stream(expected)
                .map(diagnostic -> diagnostic.code().name())
                .toArray(String[]::new));
        List<JsonNode> diagnostics =
                actual.required("diagnostics").valueStream().toList();
        assertThat(diagnostics).zipSatisfy(List.of(expected), CompilationResponseJsonAssert::checkSourceDiagnostic);
        return this;
    }

    /** Checks the shared diagnostic's source coordinates and available range. */
    public CompilationResponseJsonAssert containsOnlySourceDiagnostics(CompilerDiagnostic expected) {
        hasOnlyDiagnosticCodes(expected.code());
        JsonNode diagnostic = actual.required("diagnostics").get(0);
        DiagnosticLocation location = expected.location().orElseThrow();
        assertThat(diagnostic.required("phase").asString())
                .isEqualTo(expected.phase().orElseThrow());
        assertThat(diagnostic.required("message").asString()).isEqualTo(expected.message());
        assertThat(diagnostic.required("sourceFileName").asString()).isEqualTo(location.sourceFileName());
        assertThat(diagnostic.required("line").asInt())
                .isEqualTo(location.position().orElseThrow().line());
        assertThat(diagnostic.required("column").asInt())
                .isEqualTo(location.position().orElseThrow().column());
        if (location.range().isPresent()) {
            SourceSpan range = location.range().orElseThrow();
            assertThat(diagnostic.required("range").required("startOffset").asInt())
                    .isEqualTo(range.startOffset());
            assertThat(diagnostic.required("range").required("endOffset").asInt())
                    .isEqualTo(range.endOffset());
        } else {
            assertThat(diagnostic.has("range")).isFalse();
        }
        return this;
    }

    /** Preserves inclusive offsets and requires EOF to omit its nonexistent highlight range. */
    private static void checkSourceDiagnostic(JsonNode diagnostic, JackCompilationDiagnostic expected) {
        assertThat(diagnostic.required("phase").asString())
                .isEqualTo(expected.phase().name());
        assertThat(diagnostic.required("message").asString()).isEqualTo(expected.message());
        assertThat(diagnostic.required("sourceFileName").asString()).isEqualTo(expected.sourceFileName());
        assertThat(diagnostic.required("line").asInt()).isEqualTo(expected.line());
        assertThat(diagnostic.required("column").asInt()).isEqualTo(expected.column());
        if (expected.range().isPresent()) {
            SourceSpan range = expected.range().orElseThrow();
            assertThat(diagnostic.required("range").required("startOffset").asInt())
                    .isEqualTo(range.startOffset());
            assertThat(diagnostic.required("range").required("endOffset").asInt())
                    .isEqualTo(range.endOffset());
        } else {
            assertThat(diagnostic.has("range")).as("EOF has no highlight range").isFalse();
        }
    }

    /**
     * Requires only code and message, so request or internal errors cannot invent source positions.
     */
    public CompilationResponseJsonAssert containsOnlyUnlocatedDiagnostic(String code, String message) {
        hasOnlyDiagnosticCodes(code);
        JsonNode diagnostic =
                actual.required("diagnostics").valueStream().findFirst().orElseThrow();
        assertThat(diagnostic.propertyNames()).containsExactlyInAnyOrder("code", "message");
        assertThat(diagnostic.required("message").asString()).isEqualTo(message);
        return this;
    }
}
