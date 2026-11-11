package dev.yazzin.backend.shared.presentation.mapper;

import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentType;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.RepresentationContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.shared.presentation.dto.trace.CompilationTraceDto;
import dev.yazzin.backend.shared.presentation.dto.trace.relation.RelationDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.RepresentationDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.RepresentationContentDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TextContentDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TreeContentDto;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingConstants;
import org.mapstruct.Named;
import org.mapstruct.ReportingPolicy;
import org.mapstruct.SubclassExhaustiveStrategy;
import org.mapstruct.SubclassMapping;

/**
 * Maps domain traces to the frontend contract at the presentation boundary, keeping transport
 * conversions out of the compilation use case. Only wire conversions are handwritten.
 */
@Mapper(
        componentModel = MappingConstants.ComponentModel.SPRING,
        unmappedTargetPolicy = ReportingPolicy.ERROR,
        subclassExhaustiveStrategy = SubclassExhaustiveStrategy.RUNTIME_EXCEPTION)
public interface CompilationTraceDtoMapper {
    /** Maps the complete trace to the API contract used by the explorer. */
    CompilationTraceDto toApiDto(CompilationTrace trace);

    /** Preserves a representation's display data, source assignments and fragments. */
    RepresentationDto toApiDto(Representation representation);

    /** Exports relation endpoints in a deterministic order. */
    @Mapping(target = "sources", qualifiedByName = "sortedFragmentIds")
    @Mapping(target = "targets", qualifiedByName = "sortedFragmentIds")
    RelationDto toApiDto(Relation relation);

    /** Selects the text or tree payload mapping without adding a discriminator field. */
    @SubclassMapping(source = TextContent.class, target = TextContentDto.class)
    @SubclassMapping(source = TreeContent.class, target = TreeContentDto.class)
    RepresentationContentDto toApiDto(RepresentationContent content);

    /** Exports text mappings and the optional syntax identifier. */
    @Mapping(target = "syntax", source = "syntax", qualifiedByName = "syntaxToApiDto")
    TextContentDto toApiDto(TextContent content);

    /** Converts an absent syntax to null for the optional API field. */
    @Named("syntaxToApiDto")
    default String syntaxToApiDto(Optional<String> syntax) {
        return syntax.orElse(null);
    }

    /** Exports the category name provided by any trace producer. */
    default String fragmentTypeToString(FragmentType fragmentType) {
        return fragmentType.name();
    }

    /** Exports a fragment identifier as its API string value. */
    default String fragmentIdToString(FragmentId fragmentId) {
        return fragmentId.value();
    }

    /** Exports a representation identifier as its API string value. */
    default String representationIdToString(RepresentationId representationId) {
        return representationId.value();
    }

    /** Exports a relation identifier as its API string value. */
    default String relationIdToString(RelationId relationId) {
        return relationId.value();
    }

    /** Sorts endpoint IDs so API arrays do not depend on set iteration order. */
    @Named("sortedFragmentIds")
    default List<String> sortedFragmentIds(Set<FragmentId> fragmentIds) {
        return fragmentIds.stream().map(FragmentId::value).sorted().toList();
    }
}
