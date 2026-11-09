package dev.yazzin.backend.presentation.mapper;

import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentType;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.content.RepresentationContent;
import dev.yazzin.backend.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.presentation.dto.trace.CompilationTraceDto;
import dev.yazzin.backend.presentation.dto.trace.relation.RelationDto;
import dev.yazzin.backend.presentation.dto.trace.representation.RepresentationDto;
import dev.yazzin.backend.presentation.dto.trace.representation.content.RepresentationContentDto;
import dev.yazzin.backend.presentation.dto.trace.representation.content.TextContentDto;
import dev.yazzin.backend.presentation.dto.trace.representation.content.TreeContentDto;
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

    @Mapping(target = "displayName", source = "stage", qualifiedByName = "stageDisplayName")
    RepresentationDto toDto(Representation representation);

    /** Provides the user-facing name while keeping stage identifiers stable. */
    @Named("stageDisplayName")
    default String stageDisplayName(String stage) {
        return switch (stage) {
            case JackCompilationStages.JACK -> "Jack";
            case JackCompilationStages.AST -> "AST";
            case JackCompilationStages.OPTIMIZED_AST -> "Optimized AST";
            case JackCompilationStages.OPTIMIZED_JACK -> "Optimized Jack";
            case JackCompilationStages.VM -> "VM";
            case JackCompilationStages.HACK -> "Hack";
            case JackCompilationStages.BINARY -> "Binary";
            default -> stage;
        };
    }

    /** Omits the source filename for representations shared by the whole program. */
    default String sourceFileToDto(Optional<String> sourceFile) {
        return sourceFile.orElse(null);
    }

    @Mapping(target = "sources", qualifiedByName = "sortedFragmentIds")
    @Mapping(target = "targets", qualifiedByName = "sortedFragmentIds")
    RelationDto toDto(Relation relation);

    @SubclassMapping(source = TextContent.class, target = TextContentDto.class)
    @SubclassMapping(source = TreeContent.class, target = TreeContentDto.class)
    RepresentationContentDto toDto(RepresentationContent content);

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
