package dev.yazzin.backend.support.trace;

import static dev.yazzin.backend.support.trace.TraceContractSamples.CONTRACT_RESOURCE_DIRECTORY;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.BinaryFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.HackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.JackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.fragment.VmFragmentType;
import dev.yazzin.backend.pascal.domain.model.fragment.JasminFragmentType;
import dev.yazzin.backend.pascal.domain.model.fragment.PascalFragmentType;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.*;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.RepresentationContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeContent;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;
import tools.jackson.core.JsonParser;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.cfg.ConstructorDetector;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.module.SimpleModule;

/** Loads domain objects from JSON independently of the exported frontend JSON. */
public final class TraceContractFixtures {
    private static final JsonMapper CONFIG_MAPPER = JsonMapper.builder()
            .addModule(new SimpleModule().addDeserializer(FragmentType.class, new FragmentTypeDeserializer()))
            .constructorDetector(ConstructorDetector.USE_PROPERTIES_BASED)
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .addMixIn(FragmentId.class, IdentifierMixin.class)
            .addMixIn(RelationId.class, IdentifierMixin.class)
            .addMixIn(RepresentationId.class, IdentifierMixin.class)
            .addMixIn(RepresentationContent.class, ContentMixin.class)
            .build();

    /** Lists each representation vocabulary in the established frontend contract order. */
    public static List<FragmentType> fragmentTypes() {
        return Stream.<FragmentType[]>of(
                        JackFragmentType.values(),
                        AstFragmentType.values(),
                        VmFragmentType.values(),
                        HackFragmentType.values(),
                        BinaryFragmentType.values(),
                        PascalFragmentType.values(),
                        JasminFragmentType.values())
                .flatMap(Arrays::stream)
                .toList();
    }

    /** Resolves fixture category names without adding JSON dependencies to domain enums. */
    private static final class FragmentTypeDeserializer extends ValueDeserializer<FragmentType> {
        @Override
        public FragmentType deserialize(JsonParser parser, DeserializationContext context) {
            String name = parser.getString();
            return fragmentTypes().stream()
                    .filter(type -> type.name().equals(name))
                    .findFirst()
                    .orElse(() -> name);
        }
    }

    private TraceContractFixtures() {}

    /** Loads Jack, AST and VM fragments with text ranges, containment and translation relations. */
    public static CompilationTrace assignmentTrace() {
        return load(CONTRACT_RESOURCE_DIRECTORY + "assignment.input.json");
    }

    /** Supplies a many-to-many replacement with unsorted endpoint IDs, a removal and an insertion. */
    public static CompilationTrace optimizationTrace() {
        return load(CONTRACT_RESOURCE_DIRECTORY + "optimization.input.json");
    }

    /** Loads a producer-defined representation to exercise the shared trace contract. */
    public static CompilationTrace customRepresentationTrace() {
        return load(CONTRACT_RESOURCE_DIRECTORY + "custom-representation.input.json");
    }

    private static CompilationTrace load(String resourceName) {
        try (InputStream input = TraceContractFixtures.class.getResourceAsStream(resourceName)) {
            Objects.requireNonNull(input, "Missing JSON fixture: " + resourceName);
            return CONFIG_MAPPER.readValue(input, CompilationTrace.class);
        } catch (IOException exception) {
            throw new UncheckedIOException("Cannot read JSON fixture: " + resourceName, exception);
        }
    }

    // Keep fixture serialization rules outside the domain and allow readable scalar IDs in JSON.
    private abstract static class IdentifierMixin {
        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        IdentifierMixin(String value) {}
    }

    // Content fields select the domain subtype without adding a discriminator to the fixture.
    @JsonTypeInfo(use = JsonTypeInfo.Id.DEDUCTION)
    @JsonSubTypes({@JsonSubTypes.Type(TextContent.class), @JsonSubTypes.Type(TreeContent.class)})
    private interface ContentMixin {}
}
