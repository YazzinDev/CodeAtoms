package dev.yazzin.backend.assertions;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;
import java.util.List;
import org.assertj.core.api.AbstractAssert;
import tools.jackson.databind.JsonNode;

/** Assertions for the JSON fields and values consumed by the frontend trace decoder. */
public final class CompilationTraceJsonAssert extends AbstractAssert<CompilationTraceJsonAssert, JsonNode> {
    private static final String REPRESENTATIONS = "representations";
    private static final String RELATIONS = "relations";
    private static final String OPTIMIZATION_STEPS = "optimizationSteps";
    private static final String ID = "id";
    private static final String TYPE = "type";
    private static final String DISPLAY_NAME = "displayName";
    private static final String CONTENT = "content";
    private static final String FRAGMENTS = "fragments";
    private static final String SOURCES = "sources";
    private static final String TARGETS = "targets";

    private CompilationTraceJsonAssert(JsonNode traceJson) {
        super(traceJson, CompilationTraceJsonAssert.class);
    }

    /**
     * Starts assertions on the serialized trace JSON.
     *
     * @param traceJson the JSON produced by the configured ObjectMapper
     * @return assertions for that JSON
     */
    public static CompilationTraceJsonAssert assertThatTraceJson(JsonNode traceJson) {
        return new CompilationTraceJsonAssert(traceJson);
    }

    /**
     * Checks the trace root fields. This rejects an extra
     * root-level fragment registry or response wrapper.
     *
     * @return this assertion for chaining
     */
    public CompilationTraceJsonAssert hasOnlyTraceFields() {
        isNotNull();
        assertThat(actual.propertyNames()).containsExactlyInAnyOrder(REPRESENTATIONS, RELATIONS, OPTIMIZATION_STEPS);
        return this;
    }

    /** Checks the representation display names in the order presented to the frontend. */
    public CompilationTraceJsonAssert hasRepresentationNames(String... displayNames) {
        isNotNull();
        assertThat(actual.required(REPRESENTATIONS)
                        .valueStream()
                        .map(representation ->
                                representation.required(DISPLAY_NAME).asString())
                        .toList())
                .as("representation display order")
                .containsExactly(displayNames);
        return this;
    }

    /** Checks the complete text of one named representation, including whitespace and line endings. */
    public CompilationTraceJsonAssert hasRepresentationText(String displayName, String expectedText) {
        assertThat(representation(displayName)
                        .required(CONTENT)
                        .required("text")
                        .asString())
                .as("text of %s", displayName)
                .isEqualTo(expectedText);
        return this;
    }

    /** Checks that a named tree representation has one root with the expected label. */
    public CompilationTraceJsonAssert hasSingleTreeRoot(String displayName, String expectedLabel) {
        assertThat(representation(displayName)
                        .required(CONTENT)
                        .required("roots")
                        .valueStream()
                        .toList())
                .as("root of %s", displayName)
                .singleElement()
                .satisfies(root -> assertThat(root.required("label").asString()).isEqualTo(expectedLabel));
        return this;
    }

    /** Checks that every relation exports only its ID, type and fragment endpoints. */
    public CompilationTraceJsonAssert hasOnlyRelationFields() {
        isNotNull();
        for (JsonNode relation : actual.path(RELATIONS)) {
            assertThat(relation.propertyNames()).containsExactlyInAnyOrder(ID, TYPE, SOURCES, TARGETS);
        }
        return this;
    }

    /**
     * Checks representation, fragment and relation IDs, including relation endpoints. Every ID must
     * be a JSON string rather than a serialized Java ID object.
     *
     * @return this assertion for chaining
     */
    public CompilationTraceJsonAssert hasStringIds() {
        isNotNull();
        actual.path(REPRESENTATIONS).valueStream().forEach(representation -> {
            assertThat(representation.path(ID).isString())
                    .as("representation ID is a string")
                    .isTrue();
            representation
                    .path(FRAGMENTS)
                    .valueStream()
                    .forEach(fragment -> assertThat(fragment.path(ID).isString())
                            .as("fragment ID is a string")
                            .isTrue());
        });
        actual.path(RELATIONS).valueStream().forEach(relation -> {
            assertThat(relation.path(ID).isString())
                    .as("relation ID is a string")
                    .isTrue();
            assertStringArray(relation.path(SOURCES), SOURCES);
            assertStringArray(relation.path(TARGETS), TARGETS);
        });
        return this;
    }

    /**
     * Checks that a representation's text content contains its text, fragment mappings and syntax.
     *
     * @param displayName the text representation to inspect
     * @return this assertion for chaining
     */
    public CompilationTraceJsonAssert hasTextRepresentationFieldsWithSyntax(String displayName) {
        JsonNode content = representation(displayName).path(CONTENT);
        assertThat(content.propertyNames())
                .as("text payload fields for %s", displayName)
                .containsExactlyInAnyOrder("text", "fragmentTextMappings", "lineNumberMappings", "syntax");
        return this;
    }

    /**
     * Checks that a representation's content contains only the AST roots field.
     *
     * @param displayName the tree representation to inspect
     * @return this assertion for chaining
     */
    public CompilationTraceJsonAssert hasTreeRepresentationFields(String displayName) {
        JsonNode content = representation(displayName).path(CONTENT);
        assertThat(content.propertyNames())
                .as("tree payload fields for %s", displayName)
                .containsExactly("roots");
        return this;
    }

    /**
     * Checks that source and target IDs are complete and sorted in the JSON arrays. The expected
     * lists can be supplied in any order. The exported arrays must be sorted.
     *
     * @param relationId the relation to inspect
     * @param sources all expected source fragment IDs
     * @param targets all expected target fragment IDs
     * @return this assertion for chaining
     */
    public CompilationTraceJsonAssert hasSortedRelationEndpoints(
            RelationId relationId, List<FragmentId> sources, List<FragmentId> targets) {
        JsonNode relation = relation(relationId);
        assertThat(stringValues(relation.path(SOURCES)))
                .as("sources of %s", relationId.value())
                .containsExactlyElementsOf(
                        sources.stream().map(FragmentId::value).sorted().toList());
        assertThat(stringValues(relation.path(TARGETS)))
                .as("targets of %s", relationId.value())
                .containsExactlyElementsOf(
                        targets.stream().map(FragmentId::value).sorted().toList());
        return this;
    }

    /**
     * Checks that targets is an empty JSON array, rather than null or a missing field. Optimization
     * relations use this representation for removed fragments.
     *
     * @param relationId the relation whose targets are checked
     * @return this assertion for chaining
     */
    public CompilationTraceJsonAssert hasEmptyTargets(RelationId relationId) {
        JsonNode targets = relation(relationId).path(TARGETS);
        assertThat(targets.isArray()).as("elimination targets are a JSON array").isTrue();
        assertThat(targets.size()).as("elimination has no targets").isZero();
        return this;
    }

    private JsonNode representation(String displayName) {
        isNotNull();
        return actual.path(REPRESENTATIONS)
                .valueStream()
                .filter(representation ->
                        representation.path(DISPLAY_NAME).asString().equals(displayName))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing representation: " + displayName));
    }

    private JsonNode relation(RelationId relationId) {
        isNotNull();
        return actual.path(RELATIONS)
                .valueStream()
                .filter(relation -> relation.path(ID).asString().equals(relationId.value()))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing relation: " + relationId.value()));
    }

    private void assertStringArray(JsonNode endpoints, String endpointRole) {
        assertThat(endpoints.isArray()).as("%s are a JSON array", endpointRole).isTrue();
        assertThat(endpoints.valueStream().toList())
                .as("%s contain string IDs", endpointRole)
                .allSatisfy(endpoint -> assertThat(endpoint.isString()).isTrue());
    }

    private List<String> stringValues(JsonNode values) {
        return values.valueStream().map(JsonNode::asString).toList();
    }
}
