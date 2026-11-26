package dev.yazzin.backend.nand2tetris.config;

import dev.yazzin.backend.nand2tetris.application.port.CpuEmulator;
import dev.yazzin.backend.nand2tetris.application.service.VmHackMappingValidationService;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenarioSet;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.BranchMappingProgramService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.FunctionMappingProgramService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.MappingScenarioService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.VmHackMappingValidationProgramService;
import dev.yazzin.backend.nand2tetris.infrastructure.emulator.Nand2TetrisCpuEmulator;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.MappingScenarioLoader;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Connects mapping validation to the bundled CPU emulator without requiring it for ordinary compilation. */
@Configuration(proxyBeanMethods = false)
public class MappingValidationConfiguration {
    /** Runs validation cases on the bundled Nand2Tetris CPU. */
    @Bean
    CpuEmulator cpuEmulator() {
        return new Nand2TetrisCpuEmulator();
    }

    /** Creates the service that prepares isolated mapping programs and compares CPU results. */
    @Bean
    VmHackMappingValidationProgramService vmHackMappingValidationProgramService() {
        // Load the fixed scenarios once for all validation requests.
        MappingScenarioLoader mappingScenarioLoader = new MappingScenarioLoader();
        List<MappingScenarioSet> scenarioSets = mappingScenarioLoader.loadScenarioSets();

        // Connect scenario selection with the branch and function test programs.
        MappingScenarioService mappingScenarioService = new MappingScenarioService(scenarioSets);
        BranchMappingProgramService branchMappingProgramService = new BranchMappingProgramService();
        FunctionMappingProgramService functionMappingProgramService = new FunctionMappingProgramService();
        VmHackMappingValidationProgramService validationProgramService = new VmHackMappingValidationProgramService(
                mappingScenarioService, branchMappingProgramService, functionMappingProgramService);
        return validationProgramService;
    }

    /** Connects compilation, execution and comparison for one submitted mapping. */
    @Bean
    VmHackMappingValidationService vmHackMappingValidationService(
            HackCompilerService hackCompilerService,
            BinaryCompilerService binaryCompilerService,
            VmHackMappingValidationProgramService vmHackMappingValidationProgramService,
            CpuEmulator cpuEmulator) {
        VmHackMappingValidationService mappingValidationService = new VmHackMappingValidationService(
                hackCompilerService, binaryCompilerService, vmHackMappingValidationProgramService, cpuEmulator);
        return mappingValidationService;
    }
}
