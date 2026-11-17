package dev.yazzin.backend.nand2tetris.config;

import dev.yazzin.backend.nand2tetris.application.port.CpuEmulator;
import dev.yazzin.backend.nand2tetris.application.service.VmHackMappingValidationService;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.ArithmeticMappingTestCaseService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.BranchMappingTestCaseService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.FunctionMappingProgramService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.FunctionMappingTestCaseService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.MappingRamPreparationService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.MemoryMappingTestCaseService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.VmHackMappingValidationProgramService;
import dev.yazzin.backend.nand2tetris.infrastructure.emulator.CpuEmulatorProcess;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Connects mapping validation to the external CPU without requiring it for ordinary compilation. */
@Configuration(proxyBeanMethods = false)
public class MappingValidationConfiguration {
    /** Configures the CPU process with the server's NAND2TETRIS_TOOLS directory. */
    @Bean
    CpuEmulator cpuEmulator(@Value("${NAND2TETRIS_TOOLS:}") String toolsPath) {
        CpuEmulator cpuEmulator = new CpuEmulatorProcess(toolsPath);
        return cpuEmulator;
    }

    /** Creates the service that prepares isolated mapping programs and compares CPU results. */
    @Bean
    VmHackMappingValidationProgramService vmHackMappingValidationProgramService() {
        MappingRamPreparationService mappingRamPreparationService = new MappingRamPreparationService();
        ArithmeticMappingTestCaseService arithmeticMappingTestCaseService =
                new ArithmeticMappingTestCaseService(mappingRamPreparationService);
        MemoryMappingTestCaseService memoryMappingTestCaseService =
                new MemoryMappingTestCaseService(mappingRamPreparationService);
        BranchMappingTestCaseService branchMappingTestCaseService =
                new BranchMappingTestCaseService(mappingRamPreparationService);
        FunctionMappingTestCaseService functionMappingTestCaseService =
                new FunctionMappingTestCaseService(mappingRamPreparationService);
        FunctionMappingProgramService functionMappingProgramService = new FunctionMappingProgramService();
        VmHackMappingValidationProgramService validationProgramService = new VmHackMappingValidationProgramService(
                arithmeticMappingTestCaseService,
                memoryMappingTestCaseService,
                branchMappingTestCaseService,
                functionMappingTestCaseService,
                functionMappingProgramService);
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
