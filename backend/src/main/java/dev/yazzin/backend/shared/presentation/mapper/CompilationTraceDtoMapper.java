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
    CompilationTraceDto toDto(CompilationTrace trace);

    RepresentationDto toDto(Representation representation);

    @Mapping(target = "sources", qualifiedByName = "sortedFragmentIds")
    @Mapping(target = "targets", qualifiedByName = "sortedFragmentIds")
    RelationDto toDto(Relation relation);

    @SubclassMapping(source = TextContent.class, target = TextContentDto.class)
    @SubclassMapping(source = TreeContent.class, target = TreeContentDto.class)
    RepresentationContentDto toDto(RepresentationContent content);

    @Mapping(target = "syntax", source = "syntax", qualifiedByName = "syntaxToApiDto")
    TextContentDto toDto(TextContent content);

    /** Converts an absent syntax to null for the optional API field. */
    @Named("syntaxToApiDto")
    default String syntaxToApiDto(Optional<String> syntax) {
        return syntax.orElse(null);
    }

    /** Preserves the existing JSON category strings for every representation enum. */
    default String fragmentTypeToString(FragmentType fragmentType) {
        return fragmentType.name();
    }

    default String fragmentIdToString(FragmentId fragmentId) {
        return fragmentId.value();
    }

    default String representationIdToString(RepresentationId representationId) {
        return representationId.value();
    }

    default String relationIdToString(RelationId relationId) {
        return relationId.value();
    }

    @Named("sortedFragmentIds")
    default List<String> sortedFragmentIds(Set<FragmentId> fragmentIds) {
        // Sorting prevents JVM set iteration order from changing the exported contract.
        return fragmentIds.stream().map(FragmentId::value).sorted().toList();
    }
}
