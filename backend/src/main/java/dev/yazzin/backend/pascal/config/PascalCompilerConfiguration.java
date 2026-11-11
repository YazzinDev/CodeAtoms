package dev.yazzin.backend.pascal.config;

import dev.yazzin.backend.pascal.application.service.PascalCompilationService;
import dev.yazzin.backend.pascal.domain.compiler.StupsPascalCompiler;
import dev.yazzin.backend.pascal.domain.service.trace.JasminRepresentationProjectionService;
import dev.yazzin.backend.pascal.domain.service.trace.PascalParseTreeRepresentationProjectionService;
import dev.yazzin.backend.pascal.domain.service.trace.PascalSourceRepresentationProjectionService;
import dev.yazzin.backend.pascal.domain.service.trace.PascalTraceAssemblyService;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Connects the Pascal compiler and trace services for compilation requests. */
@Configuration(proxyBeanMethods = false)
public class PascalCompilerConfiguration {
    /** Shares the stateless compiler entry point while each call owns its compilation data. */
    @Bean
    StupsPascalCompiler stupsPascalCompiler() {
        return new StupsPascalCompiler();
    }

    /** Wires the projections that turn collected Pascal observations into the three explorer views. */
    @Bean
    PascalTraceAssemblyService pascalTraceAssemblyService() {
        return new PascalTraceAssemblyService(
                new PascalSourceRepresentationProjectionService(),
                new PascalParseTreeRepresentationProjectionService(),
                new JasminRepresentationProjectionService());
    }

    /** Combines compilation and trace validation for the Pascal endpoint. */
    @Bean
    PascalCompilationService pascalCompilationService(
            StupsPascalCompiler stupsPascalCompiler,
            PascalTraceAssemblyService pascalTraceAssemblyService,
            CompilationTraceValidationService compilationTraceValidationService) {
        return new PascalCompilationService(
                stupsPascalCompiler, pascalTraceAssemblyService, compilationTraceValidationService);
    }
}
