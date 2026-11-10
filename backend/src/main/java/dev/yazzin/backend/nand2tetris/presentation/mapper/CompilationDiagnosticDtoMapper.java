package dev.yazzin.backend.nand2tetris.presentation.mapper;

import dev.yazzin.backend.nand2tetris.application.model.CompilationWarning;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import dev.yazzin.backend.shared.presentation.dto.compiler.diagnostic.CompilationWarningDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TextRangeDto;
import java.util.List;
import java.util.Optional;
import org.mapstruct.Mapper;
import org.mapstruct.MappingConstants;
import org.mapstruct.ReportingPolicy;

/** Keeps diagnostic transport conversion out of Application and Domain. */
@Mapper(componentModel = MappingConstants.ComponentModel.SPRING, unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface CompilationDiagnosticDtoMapper {
    /** Preserves compiler locations and exports diagnostic codes and phases as string literals. */
    CompilationDiagnosticDto toApiDto(CompilationDiagnostic diagnostic);

    /** Preserves diagnostic order in the compilation response. */
    List<CompilationDiagnosticDto> toDiagnosticApiDtos(List<CompilationDiagnostic> diagnostics);

    /** Exports a compilation warning with its stable code and message. */
    CompilationWarningDto toApiDto(CompilationWarning warning);

    /** Preserves warning order in the compilation response. */
    List<CompilationWarningDto> toApiDto(List<CompilationWarning> warnings);

    /** Reuses the inclusive range format already understood by the frontend. */
    TextRangeDto toApiDto(SourceSpan range);

    /** EOF has a position but no selectable text, so its range is omitted from JSON. */
    default TextRangeDto optionalRangeToApiDto(Optional<SourceSpan> range) {
        return range.map(this::toApiDto).orElse(null);
    }
}
