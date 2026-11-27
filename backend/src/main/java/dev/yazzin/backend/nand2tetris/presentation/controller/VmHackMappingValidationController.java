package dev.yazzin.backend.nand2tetris.presentation.controller;

import dev.yazzin.backend.nand2tetris.application.service.VmHackMappingValidationService;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingValidationResult;
import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.VmHackMappingDto;
import dev.yazzin.backend.nand2tetris.presentation.mapper.MappingValidationDtoMapper;
import dev.yazzin.backend.nand2tetris.presentation.request.VmHackMappingValidationRequest;
import dev.yazzin.backend.nand2tetris.presentation.response.MappingValidationResponse;
import dev.yazzin.backend.shared.presentation.browser.BrowserCompilerOperation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Accepts one mapping and returns semantic checks independently of JACK compilation. */
@RestController
@RequestMapping("/api/mappings/vm-hack/validate")
@RequiredArgsConstructor
public class VmHackMappingValidationController {
    private final VmHackMappingValidationService vmHackMappingValidationService;
    private final MappingValidationDtoMapper mappingValidationDtoMapper;

    /** Returns a completed test report even when the mapping fails one or more cases. */
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public MappingValidationResponse validate(@Valid @RequestBody VmHackMappingValidationRequest request) {
        VmHackMappingDto mappingDto = request.mapping();
        VmHackMapping mapping = new VmHackMapping(mappingDto.vm(), mappingDto.hack());
        MappingValidationResult result = vmHackMappingValidationService.validate(mapping);
        return mappingValidationDtoMapper.toApiDto(result);
    }

    /** Registers mapping validation for the worker and returns completed reports with status 200. */
    @Bean
    BrowserCompilerOperation<?> vmHackMappingValidationOperation() {
        return new BrowserCompilerOperation<>(
                "validateMapping",
                VmHackMappingValidationRequest.class,
                request -> ResponseEntity.ok(validate(request)));
    }
}
