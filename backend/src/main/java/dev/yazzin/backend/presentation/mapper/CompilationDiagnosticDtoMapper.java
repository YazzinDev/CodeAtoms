package dev.yazzin.backend.presentation.mapper;

import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.presentation.dto.compiler.diagnostic.CompilationDiagnosticDto;
import dev.yazzin.backend.presentation.dto.trace.representation.content.TextRangeDto;
import java.util.Optional;
import org.mapstruct.Mapper;
import org.mapstruct.MappingConstants;
import org.mapstruct.ReportingPolicy;

/** Keeps diagnostic transport conversion out of Application and Domain. */
@Mapper(componentModel = MappingConstants.ComponentModel.SPRING, unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface CompilationDiagnosticDtoMapper {
    /** Preserves compiler locations and exports diagnostic codes and phases as string literals. */
    CompilationDiagnosticDto toDto(CompilationDiagnostic diagnostic);

    /** Reuses the inclusive range format already understood by the frontend. */
    TextRangeDto toDto(SourceSpan range);

    /** EOF has a position but no selectable text, so its range is omitted from JSON. */
    default TextRangeDto optionalRangeToDto(Optional<SourceSpan> range) {
        return range.map(this::toDto).orElse(null);
    }
}
