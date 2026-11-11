package dev.yazzin.backend.shared.presentation.mapper;

import dev.yazzin.backend.shared.application.model.CompilationWarning;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticLocation;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationWarningDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TextRangeDto;
import java.util.List;
import java.util.Optional;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingConstants;
import org.mapstruct.Named;
import org.mapstruct.ReportingPolicy;

/** Keeps diagnostic transport conversion out of Application and Domain. */
@Mapper(componentModel = MappingConstants.ComponentModel.SPRING, unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface CompilationDiagnosticDtoMapper {
    /** Preserves available compiler locations while omitting unknown source details. */
    @Mapping(target = "sourceFileName", source = "location")
    @Mapping(target = "range", source = "location")
    @Mapping(target = "line", source = "location", qualifiedByName = "lineToApiDto")
    @Mapping(target = "column", source = "location", qualifiedByName = "columnToApiDto")
    CompilationDiagnosticDto toApiDto(CompilerDiagnostic diagnostic);

    /** Preserves diagnostic order in the compilation response. */
    List<CompilationDiagnosticDto> toDiagnosticApiDtos(List<CompilerDiagnostic> diagnostics);

    /** Exports a compilation warning with its stable code and message. */
    CompilationWarningDto toApiDto(CompilationWarning warning);

    /** Preserves warning order in the compilation response. */
    List<CompilationWarningDto> toApiDto(List<CompilationWarning> warnings);

    /** Reuses the inclusive range format already understood by the frontend. */
    TextRangeDto toApiDto(SourceSpan range);

    /** Omits the phase when the compiler does not provide one. */
    default String phaseToApiDto(Optional<String> phase) {
        return phase.orElse(null);
    }

    /** Omits the source name when the diagnostic has no location. */
    default String sourceFileNameToApiDto(Optional<DiagnosticLocation> location) {
        return location.map(DiagnosticLocation::sourceFileName).orElse(null);
    }

    /** Omits the range when the diagnostic has no selectable source text. */
    default TextRangeDto rangeToApiDto(Optional<DiagnosticLocation> location) {
        return location.flatMap(DiagnosticLocation::range).map(this::toApiDto).orElse(null);
    }

    /** Omits the line when the compiler does not provide a position. */
    @Named("lineToApiDto")
    default Integer lineToApiDto(Optional<DiagnosticLocation> location) {
        return location.flatMap(DiagnosticLocation::position)
                .map(SourcePosition::line)
                .orElse(null);
    }

    /** Omits the column when the compiler does not provide a position. */
    @Named("columnToApiDto")
    default Integer columnToApiDto(Optional<DiagnosticLocation> location) {
        return location.flatMap(DiagnosticLocation::position)
                .map(SourcePosition::column)
                .orElse(null);
    }
}
